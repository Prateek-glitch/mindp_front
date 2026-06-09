import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireAuth, requireRole, getOrgId } from "@/lib/auth-server";
import { handleApiError } from "@/lib/api-error-handler";
export const dynamic = "force-dynamic";


export async function GET(request: NextRequest) {
  try {
    const session = await requireAuth();
    const supabase = await createClient();

    // Require admin or manager role
    const roleData = await requireRole(session.user.id, ["admin", "manager"]);

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "50");
    const offset = parseInt(searchParams.get("offset") || "0");
    const action = searchParams.get("action");

    let query = supabase
      .from("audit_logs")
      .select("*")
      .eq("org_id", roleData.org_id!)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (action) {
      query = query.eq("action", action);
    }

    const { data, error } = await query;

    if (error) throw error;

    return NextResponse.json({ logs: data });
  } catch (error) {
    return handleApiError(error);
  }
}
