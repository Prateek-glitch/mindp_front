import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/auth-server'
import { handleApiError } from '@/lib/api-error-handler'
import { interventionSchema } from '@/lib/validations/interventions'
export const dynamic = "force-dynamic";


export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await requireAuth()
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('interventions')
      .select('*')
      .eq('id', params.id)
      .eq('assigned_to', session.user.id)
      .single()

    if (error) throw error

    if (!data) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    return NextResponse.json({ intervention: data })
  } catch (error) {
    return handleApiError(error)
  }
}

// export async function PATCH(
//   request: NextRequest,
//   { params }: { params: { id: string } }
// ) {
//   try {
//     const session = await requireAuth()
//     const supabase = await createClient()

//     const body = await request.json()
    
//     // Validate partial update
//     const validatedData = interventionSchema.partial().parse(body)

//     const { data, error } = await supabase
//       .from('interventions')
//       .update({
//         ...validatedData,
//         updated_at: new Date().toISOString(),
//       })
//       .eq('id', params.id)
//       .eq('assigned_to', session.user.id)
//       .select()
//       .single()

//     if (error) throw error

//     return NextResponse.json({ intervention: data })
//   } catch (error) {
//     return handleApiError(error)
//   }
// }

// export async function DELETE(
//   request: NextRequest,
//   { params }: { params: { id: string } }
// ) {
//   try {
//     const session = await requireAuth()
//     const supabase = await createClient()

//     const { error } = await supabase
//       .from('interventions')
//       .delete()
//       .eq('id', params.id)
//       .eq('assigned_to', session.user.id)

//     if (error) throw error

//     return NextResponse.json({ success: true }, { status: 204 })
//   } catch (error) {
//     return handleApiError(error)
//   }
// }