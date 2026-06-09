import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireAuth, getOrgId } from "@/lib/auth-server";
import { handleApiError } from "@/lib/api-error-handler";
export const dynamic = "force-dynamic";


export async function GET(request: NextRequest) {
  try {
    const session = await requireAuth();
    const supabase = await createClient();

    const orgId = await getOrgId(session.user.id);

    // MVP Mock Bypass: Return mock data
    const data = [
      {
        id: "inv_001",
        invoice_date: "2026-01-09T00:00:00Z",
        total_amount: 18525,
        status: "paid",
        pdf_url: "#",
      },
      {
        id: "inv_002",
        invoice_date: "2025-12-09T00:00:00Z",
        total_amount: 18525,
        status: "paid",
        pdf_url: "#",
      }
    ];

    return NextResponse.json({ invoices: data });
  } catch (error) {
    return handleApiError(error);
  }
}
