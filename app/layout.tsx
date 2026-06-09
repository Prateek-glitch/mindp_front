import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Providers } from '@/components/Providers'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Mindpex - Intelligence Platform',
  description: 'Talent Intelligence Platform for employee analytics and performance tracking',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.className} bg-background text-foreground antialiased tracking-tight transition-colors`}>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  )
}
