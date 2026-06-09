import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
export const dynamic = "force-dynamic";


export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const body = await request.json()
    
    const { email, password } = body
    
    // Validate input
    if (!email || !password) {
      return NextResponse.json({ 
        error: 'Email and password are required' 
      }, { status: 400 })
    }

    // Sign in with Supabase
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    })

    if (error) {
      console.error('Login error:', error)
      return NextResponse.json({ 
        error: 'Invalid email or password' 
      }, { status: 401 })
    }

    if (!data.user) {
      return NextResponse.json({ 
        error: 'Login failed' 
      }, { status: 401 })
    }

    // Get user's organization and role
    const { data: roleData } = await supabase
      .from('user_roles')
      .select('org_id, role')
      .eq('user_id', data.user.id)
      .single()

    // Log audit trail
    if (roleData) {
      await supabase.from('audit_logs').insert({
        user_id: data.user.id,
        org_id: roleData.org_id,
        action: 'user_login',
        resource_type: 'user',
        resource_id: data.user.id,
        metadata: { email },
        created_at: new Date().toISOString()
      })
    }

    return NextResponse.json({ 
      success: true,
      message: 'Login successful',
      user: {
        id: data.user.id,
        email: data.user.email,
        role: roleData?.role,
        org_id: roleData?.org_id
      }
    })
    
  } catch (error: any) {
    console.error('Login error:', error)
    return NextResponse.json({ 
      error: error.message || 'Internal server error' 
    }, { status: 500 })
  }
}