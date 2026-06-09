-- ================================================================
-- Mindpex Billing System — Usage Tracking Tables
-- Migration: Create usage_logs and customer_billing_summary
--
-- IMPORTANT: usage_logs is an IMMUTABLE, APPEND-ONLY audit ledger.
--   - No UPDATE or DELETE operations allowed via RLS.
--   - Every processed conversation creates exactly one record.
--   - This table is the official billing source of truth.
-- ================================================================

-- ================================
-- 1. Create ENUM types
-- ================================
DO $$ BEGIN
  CREATE TYPE public.stt_provider AS ENUM (
    'deepgram',
    'google',
    'azure',
    'aws',
    'whisper',
    'assembly_ai'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE public.billing_sync_status AS ENUM (
    'pending',
    'synced',
    'failed',
    'retry'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- ================================
-- 2. Create usage_logs table
-- ================================
CREATE TABLE IF NOT EXISTS public.usage_logs (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id           text NOT NULL,
  organization_id       text NOT NULL,
  session_id            text NOT NULL,
  processed_minutes     numeric(12, 4) NOT NULL CHECK (processed_minutes >= 0),
  provider_used         public.stt_provider NOT NULL,
  routing_quality_score numeric(5, 2) CHECK (routing_quality_score >= 0 AND routing_quality_score <= 100),
  processing_timestamp  timestamptz NOT NULL DEFAULT now(),
  billing_cycle         text NOT NULL,  -- format: YYYY-MM
  created_at            timestamptz NOT NULL DEFAULT now()
);

-- Immutability: no UPDATE or DELETE via RLS
ALTER TABLE public.usage_logs ENABLE ROW LEVEL SECURITY;

-- Indexes for billing aggregation queries
CREATE INDEX IF NOT EXISTS idx_usage_logs_org_cycle
  ON public.usage_logs (organization_id, billing_cycle);

CREATE INDEX IF NOT EXISTS idx_usage_logs_customer_cycle
  ON public.usage_logs (customer_id, billing_cycle);

CREATE INDEX IF NOT EXISTS idx_usage_logs_session
  ON public.usage_logs (session_id);

CREATE INDEX IF NOT EXISTS idx_usage_logs_created
  ON public.usage_logs (created_at);

-- Prevent duplicate session billing
CREATE UNIQUE INDEX IF NOT EXISTS idx_usage_logs_session_unique
  ON public.usage_logs (session_id);

-- RLS Policies: INSERT only (append-only ledger)
CREATE POLICY "usage_logs_insert_service"
  ON public.usage_logs
  FOR INSERT
  TO service_role
  WITH CHECK (true);

CREATE POLICY "usage_logs_select_service"
  ON public.usage_logs
  FOR SELECT
  TO service_role
  USING (true);

-- Authenticated users can read their org's logs (for admin dashboards)
CREATE POLICY "usage_logs_select_authenticated"
  ON public.usage_logs
  FOR SELECT
  TO authenticated
  USING (
    organization_id IN (
      SELECT org_id FROM public.user_roles WHERE user_id = auth.uid()
    )
  );

-- CRITICAL: No UPDATE or DELETE policies exist.
-- This makes the table effectively immutable via API access.

-- ================================
-- 3. Create customer_billing_summary table
-- ================================
CREATE TABLE IF NOT EXISTS public.customer_billing_summary (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id     text NOT NULL,
  organization_id text NOT NULL,
  billing_cycle   text NOT NULL,  -- format: YYYY-MM
  total_minutes   numeric(12, 4) NOT NULL DEFAULT 0 CHECK (total_minutes >= 0),
  usage_rate      numeric(10, 2) NOT NULL DEFAULT 1.00,
  usage_fee       numeric(12, 2) NOT NULL DEFAULT 0 CHECK (usage_fee >= 0),
  platform_fee    numeric(12, 2) NOT NULL DEFAULT 0 CHECK (platform_fee >= 0),
  gst_rate        numeric(5, 4) NOT NULL DEFAULT 0.18,
  gst_amount      numeric(12, 2) NOT NULL DEFAULT 0 CHECK (gst_amount >= 0),
  invoice_total   numeric(12, 2) NOT NULL DEFAULT 0 CHECK (invoice_total >= 0),
  zoho_invoice_id text,
  sync_status     public.billing_sync_status NOT NULL DEFAULT 'pending',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),

  -- One summary per customer per billing cycle
  CONSTRAINT uq_customer_billing_cycle UNIQUE (customer_id, billing_cycle)
);

ALTER TABLE public.customer_billing_summary ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_billing_summary_org_cycle
  ON public.customer_billing_summary (organization_id, billing_cycle);

CREATE INDEX IF NOT EXISTS idx_billing_summary_sync
  ON public.customer_billing_summary (sync_status);

-- RLS Policies
CREATE POLICY "billing_summary_select_service"
  ON public.customer_billing_summary
  FOR ALL
  TO service_role
  WITH CHECK (true);

CREATE POLICY "billing_summary_select_authenticated"
  ON public.customer_billing_summary
  FOR SELECT
  TO authenticated
  USING (
    organization_id IN (
      SELECT org_id FROM public.user_roles WHERE user_id = auth.uid()
    )
  );

-- ================================
-- 4. Create internal_cost_tracking table (admin-only profitability)
-- ================================
CREATE TABLE IF NOT EXISTS public.internal_cost_tracking (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id text NOT NULL,
  billing_cycle   text NOT NULL,  -- format: YYYY-MM
  revenue         numeric(12, 2) NOT NULL DEFAULT 0,
  stt_cost        numeric(12, 2) NOT NULL DEFAULT 0,
  cloud_cost      numeric(12, 2) NOT NULL DEFAULT 0,
  gross_profit    numeric(12, 2) NOT NULL DEFAULT 0,
  created_at      timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT uq_cost_tracking_org_cycle UNIQUE (organization_id, billing_cycle)
);

ALTER TABLE public.internal_cost_tracking ENABLE ROW LEVEL SECURITY;

-- Only service_role can access (admin-only, never exposed to customers)
CREATE POLICY "cost_tracking_service_only"
  ON public.internal_cost_tracking
  FOR ALL
  TO service_role
  WITH CHECK (true);

-- ================================
-- 5. Auto-update timestamp trigger for billing summary
-- ================================
CREATE OR REPLACE FUNCTION public.update_billing_summary_timestamp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_catalog'
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_billing_summary_updated_at
  BEFORE UPDATE ON public.customer_billing_summary
  FOR EACH ROW
  EXECUTE FUNCTION public.update_billing_summary_timestamp();

-- ================================
-- 6. Seed initial billing summary for demo org
-- ================================
INSERT INTO public.customer_billing_summary (
  customer_id, organization_id, billing_cycle,
  total_minutes, usage_rate, usage_fee,
  platform_fee, gst_rate, gst_amount,
  invoice_total, sync_status
) VALUES (
  'cust_001', 'demo-org-001', to_char(now(), 'YYYY-MM'),
  1247, 1.00, 1247.00,
  18525.00, 0.18, 3558.96,
  23330.96, 'synced'
) ON CONFLICT (customer_id, billing_cycle) DO NOTHING;
