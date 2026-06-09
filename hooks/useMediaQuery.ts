'use client'

import { useState, useEffect } from 'react'

/**
 * SSR-safe media query hook.
 * Returns true when the viewport matches the given query.
 * Defaults to false during SSR to avoid hydration mismatches.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return

    const mql = window.matchMedia(query)
    setMatches(mql.matches)

    const handler = (e: MediaQueryListEvent) => setMatches(e.matches)
    mql.addEventListener('change', handler)
    return () => mql.removeEventListener('change', handler)
  }, [query])

  return matches
}

/**
 * Convenience: true when viewport is mobile-width (≤768px).
 */
export function useIsMobile(): boolean {
  return useMediaQuery('(max-width: 768px)')
}
