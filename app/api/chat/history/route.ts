import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
export const dynamic = "force-dynamic";


/**
 * GET /api/chat/history?anon_id=ANON_12345&limit=50
 * Fetch chat history for a specific anonymous user (for HR dashboard)
 */
export async function GET(request: NextRequest) {
  try {
    // Verify authentication
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized - Please log in" },
        { status: 401 }
      );
    }

    // Check if user has admin/HR role
    const { data: roleData, error: roleError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .single();

    if (
      roleError ||
      !roleData ||
      !["admin", "hr_manager"].includes(roleData.role)
    ) {
      return NextResponse.json(
        { error: "Forbidden - Admin or HR access required" },
        { status: 403 }
      );
    }

    // Get query parameters
    const { searchParams } = new URL(request.url);
    const anon_id = searchParams.get("anon_id");
    const limit = parseInt(searchParams.get("limit") || "50");
    const offset = parseInt(searchParams.get("offset") || "0");

    // Build query
    const adminClient = createAdminClient();
    let query = adminClient
      .from("chat_interactions")
      .select("*")
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    // Filter by anon_id if provided
    if (anon_id) {
      query = query.eq("anon_id", anon_id);
    }

    const { data, error, count } = await query;

    if (error) {
      throw error;
    }

    return NextResponse.json({
      interactions: data,
      total: count,
      limit,
      offset,
    });
  } catch (error: any) {
    console.error("Chat history API error:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
