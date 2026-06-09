'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { initPostHog, getPostHog, trackSessionStarted } from '@/lib/posthog'

/**
 * PostHogProvider — Initializes analytics and handles pageview tracking.
 * Wraps children transparently (no context needed for event tracking —
 * just import functions directly from @/lib/posthog).
 */
export default function PostHogProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  // Initialize PostHog on mount
  useEffect(() => {
    initPostHog()
    trackSessionStarted()
  }, [])

  // Track pageviews on route change
  useEffect(() => {
    const ph = getPostHog()
    if (ph && typeof ph.capture === 'function') {
      ph.capture('$pageview', {
        $current_url: window.location.href,
      })
    }
  }, [pathname])

  return <>{children}</>
}
