//use  here for supabase actual client side interaction use remove /supabase.ts
import { createBrowserClient } from '@supabase/ssr'

export const createClient = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !anonKey) {
    if (typeof window === 'undefined') {
      return new Proxy(
        {},
        {
          get() {
            return () => {
              throw new Error(
                'Supabase client is unavailable: missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY.'
              )
            }
          },
        }
      ) as any
    }

    throw new Error(
      'Supabase client is unavailable: missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY.'
    )
  }

  return createBrowserClient(url, anonKey)
}
