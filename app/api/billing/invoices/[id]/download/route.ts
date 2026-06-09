import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireAuth, getOrgId } from "@/lib/auth-server";
import { handleApiError } from "@/lib/api-error-handler";
export const dynamic = "force-dynamic";


export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await requireAuth();
    const supabase = await createClient();

    const orgId = await getOrgId(session.user.id);

    // Verify the invoice belongs to user's org
    const { data: invoice, error } = await supabase
      .from("invoices")
      .select("pdf_url, subscription_id")
      .eq("id", params.id)
      .single();

    if (error) throw error;

    // Verify subscription belongs to org
    const { data: subscription } = await supabase
      .from("billing_subscriptions")
      .select("org_id")
      .eq("id", invoice.subscription_id!)
      .single();

    if (subscription?.org_id !== orgId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Log download
    await supabase.from("audit_logs").insert({
      user_id: session.user.id,
      org_id: orgId,
      action: "invoice_downloaded",
      resource_type: "invoice",
      resource_id: params.id,
    });

    return NextResponse.json({ download_url: invoice.pdf_url });
  } catch (error) {
    return handleApiError(error);
  }
}
