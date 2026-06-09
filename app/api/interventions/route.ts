import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/auth-server'
import { handleApiError } from '@/lib/api-error-handler'
import { interventionSchema, interventionQuerySchema } from '@/lib/validations/interventions'
export const dynamic = "force-dynamic";


export async function GET(request: NextRequest) {
  try {
    const session = await requireAuth()
    const supabase = await createClient()

    // Validate query params
    const { searchParams } = new URL(request.url)
    const queryParams = interventionQuerySchema.parse({
      status: searchParams.get('status') || undefined,
    })

    let query = supabase
      .from('interventions')
      .select('*')
      .eq('assigned_to', session.user.id)
      .order('created_at', { ascending: false })

    if (queryParams.status) {
      query = query.eq('status', queryParams.status)
    }

    const { data, error } = await query

    if (error) throw error

    return NextResponse.json({ interventions: data })
  } catch (error) {
    return handleApiError(error)
  }
}

// export async function POST(request: NextRequest) {
//   try {
//     const session = await requireAuth()
//     const supabase = await createClient()

//     const body = await request.json()
    
//     // Validate input
//     const validatedData = interventionSchema.parse(body)

//     const { data, error } = await supabase
//       .from('interventions')
//       .insert({
//         ...validatedData,
//         assigned_to: session.user.id,
//         status: 'pending',
//         created_at: new Date().toISOString(),
//       })
//       .select()
//       .single()

//     if (error) throw error

//     return NextResponse.json({ intervention: data }, { status: 201 })
//   } catch (error) {
//     return handleApiError(error)
//   }
// }