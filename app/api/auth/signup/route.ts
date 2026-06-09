import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
export const dynamic = "force-dynamic";


export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const body = await request.json()
    
    const { email, password, full_name, company_name } = body
    
    // Validate input
    if (!email || !password) {
      return NextResponse.json({ 
        error: 'Email and password are required' 
      }, { status: 400 })
    }

    if (password.length < 8) {
      return NextResponse.json({ 
        error: 'Password must be at least 8 characters' 
      }, { status: 400 })
    }

    // Create user in Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: full_name || null,
        },
        emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/callback`
      }
    })

    if (authError) {
      console.error('Signup error:', authError)
      return NextResponse.json({ 
        error: authError.message 
      }, { status: 400 })
    }

    if (!authData.user) {
      return NextResponse.json({ 
        error: 'Failed to create user' 
      }, { status: 500 })
    }

    // Use admin client to bypass RLS for organization setup
    const adminClient = createAdminClient()

    // Create organization for this user
    const { data: orgData, error: orgError } = await adminClient
      .from('organizations')
      .insert({
        name: company_name || `${full_name}'s Organization`,
        industry: null,
        size: null,
        country: null,
        created_at: new Date().toISOString()
      })
      .select()
      .single()

    if (orgError) {
      console.error('Organization creation error:', orgError)
      
      // Attempt to delete the auth user since org creation failed
      await adminClient.auth.admin.deleteUser(authData.user.id)
      
      return NextResponse.json({ 
        error: 'Failed to create organization. Please try again.' 
      }, { status: 500 })
    }

    // Create user role (admin for first user)
    const { error: roleError } = await adminClient
      .from('user_roles')
      .insert({
        user_id: authData.user.id,
        org_id: orgData.id,
        role: 'admin',
        permissions: { all: true },
        created_at: new Date().toISOString()
      })

    if (roleError) {
      console.error('Role creation error:', roleError)
      
      // Cleanup: delete org and user
      await adminClient.from('organizations').delete().eq('id', orgData.id)
      await adminClient.auth.admin.deleteUser(authData.user.id)
      
      return NextResponse.json({ 
        error: 'Failed to create user role. Please try again.' 
      }, { status: 500 })
    }

    // Create default organization settings
    const { error: settingsError } = await adminClient
      .from('organization_settings')
      .insert({
        org_id: orgData.id,
        sensitivity_level: 'standard',
        cooldown_period: 30,
        playbook_low_performance: true,
        playbook_overwork_burnout: true,
        playbook_promotion_overdue: true,
        playbook_low_satisfaction: true,
        playbook_long_commute: false,
        updated_at: new Date().toISOString()
      })

    if (settingsError) {
      console.error('Settings creation error:', settingsError)
      // Not critical, continue anyway
    }

    // Log audit trail
    await adminClient.from('audit_logs').insert({
      user_id: authData.user.id,
      org_id: orgData.id,
      action: 'user_signup',
      resource_type: 'user',
      resource_id: authData.user.id,
      metadata: { email },
      created_at: new Date().toISOString()
    })

    return NextResponse.json({ 
      success: true,
      message: 'Signup successful! Please check your email to verify your account.',
      user: {
        id: authData.user.id,
        email: authData.user.email,
        org_id: orgData.id
      }
    }, { status: 201 })
    
  } catch (error: any) {
    console.error('Signup error:', error)
    return NextResponse.json({ 
      error: error.message || 'Internal server error' 
    }, { status: 500 })
  }
}