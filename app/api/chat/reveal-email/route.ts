import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
export const dynamic = "force-dynamic";


/**
 * GET /api/chat/reveal-email?anon_id=ANON_12345
 * Admin-only endpoint to reveal email from anonymous ID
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

    // Get anon_id from query params
    const { searchParams } = new URL(request.url);
    const anon_id = searchParams.get("anon_id");

    if (!anon_id) {
      return NextResponse.json(
        { error: "Missing anon_id parameter" },
        { status: 400 }
      );
    }

    // Retrieve email from anonymization table using admin client
    const adminClient = createAdminClient();
    const { data, error } = await adminClient
      .from("user_anonymization")
      .select("email, created_at")
      .eq("anon_id", anon_id)
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: "Anonymous ID not found" },
        { status: 404 }
      );
    }

    // Log this access for audit trail
    await adminClient.from("audit_logs").insert({
      user_id: user.id,
      action: "email_revealed",
      resource_type: "user_anonymization",
      resource_id: anon_id,
      metadata: {
        revealed_email: data.email,
        reason: "HR dashboard access",
      },
      ip_address:
        request.headers.get("x-forwarded-for") ||
        request.headers.get("x-real-ip"),
      created_at: new Date().toISOString(),
    });

    return NextResponse.json({
      anon_id,
      email: data.email,
      anonymized_since: data.created_at,
    });
  } catch (error: any) {
    console.error("Reveal email API error:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
