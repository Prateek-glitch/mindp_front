'use client'

import { ThemeProvider } from '@/contexts/ThemeContext'
import PostHogProvider from '@/components/PostHogProvider'
import { Toaster } from 'sonner'

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <PostHogProvider>
      <ThemeProvider>
        {children}
        <Toaster theme="dark" position="top-right" expand={false} richColors />
      </ThemeProvider>
    </PostHogProvider>
  )
}
