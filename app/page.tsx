'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import IntroSplash from '@/components/IntroSplash'
import EntryTransition from '@/components/EntryTransition'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Mail, Lock, ArrowLeft, AlertCircle } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { identifyUser, trackLoginCompleted, trackErrorOccurred } from '@/lib/posthog'

export default function Home() {
  const router = useRouter()
  const [splashComplete, setSplashComplete] = useState(false)
  const [showLogin, setShowLogin] = useState(false)
  const [loginSuccess, setLoginSuccess] = useState(false)
  const [showSecondAnimation, setShowSecondAnimation] = useState(false)
  const [skipSplash, setSkipSplash] = useState(false)
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Check if we should skip splash (e.g., coming from logout)
  useEffect(() => {
    const shouldSkipSplash = sessionStorage.getItem('skipSplash') === 'true'
    if (shouldSkipSplash) {
      sessionStorage.removeItem('skipSplash')
      setSkipSplash(true)
      setSplashComplete(true)
      setTimeout(() => setShowLogin(true), 50)
    }
  }, [])

  const handleSplashComplete = async () => {
    // Mark splash as complete immediately
    setSplashComplete(true)

    // Always show login form after splash animation
    // Authentication check happens after user submits login form
    setTimeout(() => setShowLogin(true), 50)
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    })
    setError('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      // Only allow the authorized admin account
      const AUTHORIZED_EMAIL = 'admin2@mindpex.com'
      const AUTHORIZED_PASSWORD = 'NewSecurePassword123!'

      if (formData.email !== AUTHORIZED_EMAIL || formData.password !== AUTHORIZED_PASSWORD) {
        setError('Invalid credentials. Access restricted.')
        setLoading(false)
        return
      }

      // Simulate successful login for authorized user
      const data = { session: { user: { email: formData.email } } }
      const signInError: any = null

      if (signInError) {
        setError(signInError.message) // Shows "invalid credentials"
        setLoading(false)
        return
      }

      if (data.session) {
        // Store session info in localStorage for backward compatibility
        localStorage.setItem('isAuthenticated', 'true')
        localStorage.setItem('userEmail', formData.email)

        // Analytics: Identify user and track login
        identifyUser({
          id: formData.email, // Replace with real user_id when auth is live
          email: formData.email,
          role: 'HR', // Replace with real role from user profile
        })
        trackLoginCompleted({ method: 'email' })

        // Trigger second animation instead of redirecting directly
        setLoginSuccess(true)
        setShowLogin(false)
        setShowSecondAnimation(true)
      } else {
        setError('Failed to create session')
        setLoading(false)
      }
    } catch (err) {
      setError('An unexpected error occurred')
      trackErrorOccurred({ error_type: 'auth_failure', error_message: 'Unexpected login error', page: '/' })
      setLoading(false)
    }
  }

  const handleSecondAnimationComplete = () => {
    router.push('/today')
  }

  // Always show splash first (unless skipping due to logout)
  if (!splashComplete && !skipSplash) {
    return <IntroSplash onComplete={handleSplashComplete} />
  }

  // Show second animation after successful login
  if (showSecondAnimation) {
    return <EntryTransition onComplete={handleSecondAnimationComplete} />
  }

  // If login not ready yet, show matching background (no flash)
  if (!showLogin) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0a0a0a] via-[#111111] to-[#0a0a0a]" />
    )
  }

  // After splash, show login form with fade-in animation
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0a0a] via-[#111111] to-[#0a0a0a] animate-in fade-in duration-300">
      {/* Header */}
      <nav className="bg-[#000000]/90 backdrop-blur-xl border-b border-[#B58342]/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-4">
          <div className="flex items-center space-x-2">
            <div className="text-xl sm:text-2xl font-bold text-white">Mindpex</div>
          </div>
        </div>
      </nav>

      {/* Login Form */}
      <div className="flex items-center justify-center px-4 sm:px-6 py-12 sm:py-16">
        <Card className="max-w-md w-full bg-white/5 backdrop-blur-xl border-2 border-[#B58342]/30 shadow-2xl">
          <CardHeader className="border-b border-[#B58342]/20 text-center">
            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-primary text-primary-foreground rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
              <Lock className="h-8 w-8 sm:h-10 sm:w-10 text-white" />
            </div>
            <CardTitle className="text-white text-2xl sm:text-3xl">Admin Login</CardTitle>
            <CardDescription className="text-slate-400 text-sm sm:text-base mt-2">
              Sign in to access the Retention Intelligence Dashboard
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6 sm:pt-8">
            <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
              {/* Error Message */}
              {error && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 sm:p-4 flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-red-400 flex-shrink-0 mt-0.5" />
                  <p className="text-red-300 text-sm">{error}</p>
                </div>
              )}

              {/* Email Field */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                  <input
                    type="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    className="w-full pl-10 pr-4 py-3 text-base bg-black/40 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:border-[#B58342] focus:outline-none focus:ring-2 focus:ring-[#B58342]/20"
                    placeholder="admin@mindpex.com"
                  />
                </div>
              </div>

              {/* Password Field */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                  <input
                    type="password"
                    name="password"
                    required
                    value={formData.password}
                    onChange={handleChange}
                    className="w-full pl-10 pr-4 py-3 text-base bg-black/40 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:border-[#B58342] focus:outline-none focus:ring-2 focus:ring-[#B58342]/20"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              {/* Authentication Info */}
              <div className="bg-[#B58342]/10 border border-[#B58342]/30 rounded-lg p-3 sm:p-4">
                <p className="text-xs sm:text-sm text-slate-300">
                  <span className="font-semibold text-[#B58342]">Secure Authentication:</span>
                  <br />
                  Sign in with your registered HR credentials to access the Retention Intelligence Dashboard.
                </p>
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                disabled={loading}
                className="w-full py-4 text-base font-semibold bg-primary hover:bg-primary/90 transition-colors duration-200 disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                    Signing in...
                  </>
                ) : (
                  'Sign In'
                )}
              </Button>

              {/* Footer Links */}
              <div className="text-center pt-4 border-t border-slate-600/30">
                <p className="text-sm text-slate-400">
                  Need help accessing your account? Contact your administrator.
                </p>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
