import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireAuth, requireRole, getOrgId } from "@/lib/auth-server";
import { handleApiError } from "@/lib/api-error-handler";
import { billingCycleSchema } from "@/lib/validations/billing";
export const dynamic = "force-dynamic";


export async function GET(request: NextRequest) {
  try {
    const session = await requireAuth();
    const supabase = await createClient();

    const orgId = await getOrgId(session.user.id);

    // MVP Mock Bypass: Return mock data
    const data = {
      billing_cycle: "monthly",
      active_employees: 247,
      pepm_rate: 75,
      next_billing_date: "2026-02-09T00:00:00Z",
    };

    return NextResponse.json({ subscription: data });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireAuth();
    const supabase = await createClient();

    // Require admin role
    const roleData = await requireRole(session.user.id, ["admin"]);

    const body = await request.json();

    // Validate billing cycle
    const { billing_cycle } = billingCycleSchema.parse(body);

    const { data, error } = await supabase
      .from("billing_subscriptions")
      .update({ billing_cycle })
      .eq("org_id", roleData.org_id!)
      .select()
      .single();

    if (error) throw error;

    // Log audit trail
    await supabase.from("audit_logs").insert({
      user_id: session.user.id,
      org_id: roleData.org_id,
      action: "billing_cycle_updated",
      resource_type: "subscription",
      metadata: { new_cycle: billing_cycle },
    });

    return NextResponse.json({ subscription: data });
  } catch (error) {
    return handleApiError(error);
  }
}
