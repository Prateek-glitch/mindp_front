import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
export const dynamic = "force-dynamic";


export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const body = await request.json()
    
    const { password } = body
    
    if (!password) {
      return NextResponse.json({ 
        error: 'Password is required' 
      }, { status: 400 })
    }

    if (password.length < 8) {
      return NextResponse.json({ 
        error: 'Password must be at least 8 characters' 
      }, { status: 400 })
    }

    // Update password
    const { data, error } = await supabase.auth.updateUser({
      password: password
    })

    if (error) {
      console.error('Reset password error:', error)
      return NextResponse.json({ 
        error: error.message 
      }, { status: 400 })
    }

    if (!data.user) {
      return NextResponse.json({ 
        error: 'Failed to reset password' 
      }, { status: 400 })
    }

    // Log audit trail
    const { data: roleData } = await supabase
      .from('user_roles')
      .select('org_id')
      .eq('user_id', data.user.id)
      .single()

    if (roleData) {
      await supabase.from('audit_logs').insert({
        user_id: data.user.id,
        org_id: roleData.org_id,
        action: 'password_reset',
        resource_type: 'user',
        resource_id: data.user.id,
        created_at: new Date().toISOString()
      })
    }

    return NextResponse.json({ 
      success: true,
      message: 'Password reset successful' 
    })
    
  } catch (error: any) {
    console.error('Reset password error:', error)
    return NextResponse.json({ 
      error: error.message || 'Internal server error' 
    }, { status: 500 })
  }
}