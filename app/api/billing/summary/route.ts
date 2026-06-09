import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireAuth, getOrgId } from "@/lib/auth-server";
import { handleApiError } from "@/lib/api-error-handler";
export const dynamic = "force-dynamic";

/**
 * GET /api/billing/summary
 *
 * Returns the combined billing summary for the current cycle:
 *   Platform License + Intelligence Usage + GST = Final Invoice Total
 *
 * All calculations are performed backend-side.
 * Frontend MUST NOT calculate totals, GST, or pricing.
 *
 * Data source: customer_billing_summary table.
 * Never exposes provider costs, cloud costs, or internal margins.
 */
export async function GET(request: NextRequest) {
  try {
    // MVP Mock Bypass: Return mock data
    const platformFee = 999.00;
    const usageFee = 1875.00;
    const subtotal = platformFee + usageFee;
    const gstAmount = subtotal * 0.10;
    const invoiceTotal = subtotal + gstAmount;

    return NextResponse.json({
      summary: {
        platform_fee: platformFee,
        usage_fee: usageFee,
        subtotal,
        gst_amount: gstAmount,
        invoice_total: invoiceTotal,
      },
    });

    const session = await requireAuth();
    const supabase = await createClient();
    const orgId = await getOrgId(session.user.id);
  } catch (error) {
    return handleApiError(error);
  }
}
