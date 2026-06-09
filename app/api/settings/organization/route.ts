import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireAuth, requireRole, getOrgId } from '@/lib/auth-server'
import { handleApiError } from '@/lib/api-error-handler'
import { organizationSettingsSchema } from '@/lib/validations/settings'
export const dynamic = "force-dynamic";


export async function GET(request: NextRequest) {
  try {
    const session = await requireAuth()
    const supabase = await createClient()

    const orgId = await getOrgId(session.user.id)

    const { data, error } = await supabase
      .from('organization_settings')
      .select('*')
      .eq('org_id', orgId)
      .single()

    if (error) throw error

    return NextResponse.json({ settings: data })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAuth()
    const supabase = await createClient()

    // Require admin role
    const roleData = await requireRole(session.user.id, ['admin'])

    const body = await request.json()
    
    // Validate settings
    const validatedData = organizationSettingsSchema.parse(body)

    const { data, error } = await supabase
      .from('organization_settings')
      .upsert({
        org_id: roleData.org_id,
        ...validatedData,
        updated_at: new Date().toISOString()
      })
      .select()
      .single()

    if (error) throw error

    // Log audit trail
    await supabase.from('audit_logs').insert({
      user_id: session.user.id,
      org_id: roleData.org_id,
      action: 'settings_updated',
      resource_type: 'organization_settings',
      metadata: validatedData
    })

    return NextResponse.json({ settings: data })
  } catch (error) {
    return handleApiError(error)
  }
}