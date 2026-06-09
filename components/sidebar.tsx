'use client'

import { useState, useCallback, useMemo, lazy, Suspense } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Calendar,
  BarChart3,
  Settings,
  CreditCard,
  Shield,
  Headphones,
  Clock
} from 'lucide-react'

// Lazy-load — SupportDrawer is 15KB and only needed when user clicks "Support"
const SupportDrawer = lazy(() => import('./SupportDrawer'))

interface NavItem {
  name: string
  href: string
  icon: React.ElementType
  description?: string
}

const navigation: NavItem[] = [
  {
    name: 'Today',
    href: '/today',
    icon: Calendar,
    description: 'Action Hub - Immediate tasks and urgent items'
  },
  {
    name: 'Insights',
    href: '/insights',
    icon: BarChart3,
    description: 'Aggregated cohort-level patterns'
  },
  {
    name: 'Case History',
    href: '/cases/history',
    icon: Clock,
    description: 'Archived and completed interventions'
  },
  {
    name: 'Billing',
    href: '/billing',
    icon: CreditCard,
    description: 'Plan · Invoices · Payment'
  },
  {
    name: 'Access & Security',
    href: '/access',
    icon: Shield,
    description: 'User roles · Compliance · Audit'
  },
]

export default function Sidebar() {
  const [isSupportDrawerOpen, setIsSupportDrawerOpen] = useState(false)
  const pathname = usePathname()

  const openSupport = useCallback(() => setIsSupportDrawerOpen(true), [])
  const closeSupport = useCallback(() => setIsSupportDrawerOpen(false), [])

  // Stable context object — only changes when pathname changes
  const supportContext = useMemo(() => ({
    page: pathname,
    orgId: 'demo-org-001',
    userId: 'demo-user-001'
  }), [pathname])

  return (
    <>
      {/* Sidebar - Always Static */}
      <div
        className="bg-[#0a0a0a] flex flex-col h-screen border-r border-white/10 w-64 flex-shrink-0 z-40"
      >
        {/* Header — height-matched to top navbar */}
        <div className="flex items-center px-4 py-3 sm:py-4 border-b border-white/10 min-h-[56px]">
          <div>
            <h1 className="text-lg font-bold text-white leading-none">Mindpex</h1>
            <p className="text-[10px] text-[#B58342] mt-1 tracking-wide font-medium">Intelligence Platform</p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 sm:p-4 space-y-2 overflow-y-auto">
          {navigation.map((item) => {
            const isActive = pathname === item.href
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center space-x-3 px-3 py-2.5 sm:py-2 rounded-lg transition-all ${isActive
                  ? 'bg-[#B58342]/10 text-[#d4a05a]'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
              >
                <item.icon className="h-5 w-5 flex-shrink-0" />
                <span className="font-medium text-sm sm:text-base">{item.name}</span>
              </Link>
            )
          })}
        </nav>

        {/* Settings & Support at Bottom */}
        <div className="p-3 sm:p-4 border-t border-white/10 space-y-2">
          <Link
            href="/settings"
            className={`flex items-center space-x-3 px-3 py-2.5 sm:py-2 rounded-lg transition-all ${pathname === '/settings'
              ? 'bg-[#B58342]/10 text-[#d4a05a]'
              : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
          >
            <Settings className="h-5 w-5 flex-shrink-0" />
            <span className="font-medium text-sm sm:text-base">Settings</span>
          </Link>

          <button
            onClick={openSupport}
            className="w-full flex items-center space-x-3 px-3 py-2.5 sm:py-2 rounded-lg transition-all text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <Headphones className="h-5 w-5 flex-shrink-0" />
            <span className="font-medium text-sm sm:text-base">Support & Help</span>
          </button>
        </div>
      </div>

      {/* Support Drawer — lazy loaded */}
      <Suspense fallback={null}>
        <SupportDrawer
          isOpen={isSupportDrawerOpen}
          onClose={closeSupport}
          context={supportContext}
        />
      </Suspense>
    </>
  )
}
