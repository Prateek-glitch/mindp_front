import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
export const dynamic = "force-dynamic";


export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    
    // Get current user before logout
    const { data: { user } } = await supabase.auth.getUser()
    
    // Sign out
    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error('Logout error:', error)
      return NextResponse.json({ 
        error: error.message 
      }, { status: 500 })
    }

    // Log audit trail if we had a user
    if (user) {
      const { data: roleData } = await supabase
        .from('user_roles')
        .select('org_id')
        .eq('user_id', user.id)
        .single()

      if (roleData) {
        await supabase.from('audit_logs').insert({
          user_id: user.id,
          org_id: roleData.org_id,
          action: 'user_logout',
          resource_type: 'user',
          resource_id: user.id,
          created_at: new Date().toISOString()
        })
      }
    }

    return NextResponse.json({ 
      success: true,
      message: 'Logout successful' 
    })
    
  } catch (error: any) {
    console.error('Logout error:', error)
    return NextResponse.json({ 
      error: error.message || 'Internal server error' 
    }, { status: 500 })
  }
}