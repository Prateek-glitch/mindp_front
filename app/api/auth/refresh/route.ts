import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
export const dynamic = "force-dynamic";


export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    
    // Get current session
    const { data: { session }, error: sessionError } = await supabase.auth.getSession()

    if (sessionError || !session) {
      return NextResponse.json({ 
        error: 'No active session found' 
      }, { status: 401 })
    }

    // Refresh the session
    const { data, error } = await supabase.auth.refreshSession()

    if (error) {
      console.error('Refresh error:', error)
      return NextResponse.json({ 
        error: 'Failed to refresh session' 
      }, { status: 401 })
    }

    if (!data.session) {
      return NextResponse.json({ 
        error: 'No session returned from refresh' 
      }, { status: 401 })
    }

    // Optional: Log audit trail
    if (data.user) {
      const { data: roleData } = await supabase
        .from('user_roles')
        .select('org_id')
        .eq('user_id', data.user.id)
        .single()

      if (roleData?.org_id) {
        await supabase.from('audit_logs').insert({
          user_id: data.user.id,
          org_id: roleData.org_id,
          action: 'session_refreshed',
          resource_type: 'auth',
          resource_id: data.user.id,
          metadata: { refreshed_at: new Date().toISOString() }
        })
      }
    }

    return NextResponse.json({ 
      success: true,
      message: 'Session refreshed successfully',
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at,
        expires_in: data.session.expires_in
      }
    })
    
  } catch (error: any) {
    console.error('Refresh error:', error)
    return NextResponse.json({ 
      error: error.message || 'Internal server error' 
    }, { status: 500 })
  }
}

// GET method to check session validity
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    
    // Get current session
    const { data: { session }, error } = await supabase.auth.getSession()

    if (error || !session) {
      return NextResponse.json({ 
        valid: false,
        message: 'No active session'
      }, { status: 401 })
    }

    // Check if token is expired or about to expire (within 5 minutes)
    const expiresAt = session.expires_at || 0
    const now = Math.floor(Date.now() / 1000)
    const timeUntilExpiry = expiresAt - now
    const needsRefresh = timeUntilExpiry < 300 // Less than 5 minutes

    return NextResponse.json({ 
      success: true,
      valid: true,
      needs_refresh: needsRefresh,
      expires_at: session.expires_at,
      expires_in: session.expires_in,
      time_until_expiry: timeUntilExpiry
    })
    
  } catch (error: any) {
    console.error('Session check error:', error)
    return NextResponse.json({ 
      valid: false,
      error: error.message 
    }, { status: 500 })
  }
}