import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireAuth, requireRole } from "@/lib/auth-server";
import { handleApiError } from "@/lib/api-error-handler";
import { detectionSettingsSchema } from "@/lib/validations/settings";
export const dynamic = "force-dynamic";


export async function PATCH(request: NextRequest) {
  try {
    const session = await requireAuth();
    const supabase = await createClient();

    // Require admin role
    const roleData = await requireRole(session.user.id, ["admin"]);

    const body = await request.json();

    // Validate detection settings
    const validatedData = detectionSettingsSchema.parse(body);

    const { data, error } = await supabase
      .from("organization_settings")
      .update({
        ...validatedData,
        updated_at: new Date().toISOString(),
      })
      .eq("org_id", roleData.org_id!)
      .select()
      .single();

    if (error) throw error;

    // Log audit trail
    await supabase.from("audit_logs").insert({
      user_id: session.user.id,
      org_id: roleData.org_id,
      action: "detection_settings_updated",
      resource_type: "organization_settings",
      metadata: validatedData,
    });

    return NextResponse.json({ settings: data });
  } catch (error) {
    return handleApiError(error);
  }
}
