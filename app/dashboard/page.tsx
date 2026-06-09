'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function Dashboard() {
  const router = useRouter()

  useEffect(() => {
    // Redirect to /today (legacy /dashboard support)
    router.replace('/today')
  }, [router])

  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <div className="text-white text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#B58342] mx-auto mb-4"></div>
        <p className="text-slate-300">Redirecting to Today...</p>
      </div>
    </div>
  )
}
