import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireAuth, requireRole, getOrgId } from "@/lib/auth-server";
import { handleApiError } from "@/lib/api-error-handler";
import { paymentMethodSchema } from "@/lib/validations/billing";
export const dynamic = "force-dynamic";


export async function GET(request: NextRequest) {
  try {
    const session = await requireAuth();
    const supabase = await createClient();

    const orgId = await getOrgId(session.user.id);

    // MVP Mock Bypass: Return mock data
    const data = [
      {
        id: "pm_001",
        type: "card",
        card_brand: "visa",
        last_four: "4242",
        expiry_month: 12,
        expiry_year: 2028,
        is_default: true,
      }
    ];

    return NextResponse.json({ payment_methods: data });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAuth();
    const supabase = await createClient();

    // Require admin role
    const roleData = await requireRole(session.user.id, ["admin"]);

    const body = await request.json();

    // Validate payment method
    const validatedData = paymentMethodSchema.parse(body);

    // If this is set as default, unset other defaults
    if (validatedData.is_default) {
      await supabase
        .from("payment_methods")
        .update({ is_default: false })
        .eq("org_id", roleData.org_id!);
    }

    const { data, error } = await supabase
      .from("payment_methods")
      .insert({
        org_id: roleData.org_id,
        ...validatedData,
      })
      .select(
        "id, type, card_brand, last_four, expiry_month, expiry_year, is_default"
      )
      .single();

    if (error) throw error;

    // Log audit trail
    await supabase.from("audit_logs").insert({
      user_id: session.user.id,
      org_id: roleData.org_id,
      action: "payment_method_added",
      resource_type: "payment_method",
      resource_id: data.id,
    });

    return NextResponse.json({ payment_method: data }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
