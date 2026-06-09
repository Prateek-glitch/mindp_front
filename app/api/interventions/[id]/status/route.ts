import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/auth-server'
import { handleApiError } from '@/lib/api-error-handler'
import { interventionStatusSchema } from '@/lib/validations/interventions'
export const dynamic = "force-dynamic";


export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await requireAuth()
    const supabase = await createClient()

    const body = await request.json()
    
    // Validate status update
    const { status } = interventionStatusSchema.parse(body)

    const updateData: any = {
      status,
      updated_at: new Date().toISOString()
    }

    if (status === 'completed') {
      updateData.completed_at = new Date().toISOString()
    }

    const { data, error } = await supabase
      .from('interventions')
      .update(updateData)
      .eq('id', params.id)
      .eq('assigned_to', session.user.id)
      .select()
      .single()

    if (error) throw error

    // Log audit trail
    await supabase.from('audit_logs').insert({
      user_id: session.user.id,
      action: 'intervention_status_updated',
      resource_type: 'intervention',
      resource_id: params.id,
      metadata: { new_status: status }
    })

    return NextResponse.json({ intervention: data })
  } catch (error) {
    return handleApiError(error)
  }
}