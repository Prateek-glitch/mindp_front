'use client'

import { useState, useEffect, useCallback, lazy, Suspense } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Check, CreditCard, Calendar, Headphones, Shield, Clock, User, Info } from 'lucide-react'
const SupportDrawer = lazy(() => import('@/components/SupportDrawer'))
import DangerZone from '@/components/DangerZone'
import { getCurrentBillingUser, hasPermission, getRoleLabel, getBillingActivityLog, addBillingActivity, setBillingRole, type BillingRole, type BillingActivityEntry } from '@/lib/rbac'

export default function BillingPage() {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'quarterly' | 'yearly'>('monthly')
  const [activeEmployees] = useState(247)
  const pepmRate = 75
  const [isSupportDrawerOpen, setIsSupportDrawerOpen] = useState(false)

  // Intelligence Usage data — fetched from backend, never calculated on frontend
  const [usageData, setUsageData] = useState<{
    billing_cycle: string
    minutes_processed: number
    usage_rate: number
    usage_fee: number
    gst_amount: number
    invoice_total: number
  } | null>(null)
  const [usageLoading, setUsageLoading] = useState(true)

  // Combined billing summary — fetched from backend
  const [billingSummary, setBillingSummary] = useState<{
    platform_fee: number
    usage_fee: number
    subtotal: number
    gst_amount: number
    invoice_total: number
  } | null>(null)

  // Tooltip visibility
  const [showUsageTooltip, setShowUsageTooltip] = useState(false)

  // Fetch usage data on mount and on tab revisit (calm refresh, no real-time ticker)
  const fetchUsageData = useCallback(async () => {
    try {
      const [usageRes, summaryRes] = await Promise.all([
        fetch('/api/billing/usage'),
        fetch('/api/billing/summary'),
      ])
      if (usageRes.ok) {
        const { usage } = await usageRes.json()
        setUsageData(usage)
      }
      if (summaryRes.ok) {
        const { summary } = await summaryRes.json()
        setBillingSummary(summary)
      }
    } catch {
      // Fail silently — usage card will show loading state
    } finally {
      setUsageLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchUsageData()

    // Refresh on tab revisit (enterprise-safe: no polling, no ticker)
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchUsageData()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [fetchUsageData])

  // RBAC — initialize with safe defaults, hydrate on mount
  const [billingUser, setBillingUser] = useState<{ id: string; name: string; email: string; role: BillingRole }>({ id: 'system', name: 'System', email: '', role: 'super_admin' })
  const [activityLog, setActivityLog] = useState<BillingActivityEntry[]>([])

  useEffect(() => {
    setBillingUser(getCurrentBillingUser())
    setActivityLog(getBillingActivityLog())
  }, [])

  const canModify = hasPermission(billingUser.role, 'billing.change_frequency')
  const canCancel = hasPermission(billingUser.role, 'billing.cancel_subscription')
  const canUpdatePayment = hasPermission(billingUser.role, 'billing.update_payment')

  // State for add payment method flow
  const [showAddPayment, setShowAddPayment] = useState(false)
  const [newCardNumber, setNewCardNumber] = useState('')
  const [newCardExpiry, setNewCardExpiry] = useState('')
  const [addPaymentSuccess, setAddPaymentSuccess] = useState(false)

  // Role switcher for demo
  const handleRoleSwitch = (role: BillingRole) => {
    setBillingRole(role)
    setBillingUser({ ...billingUser, role })
  }

  return (
    <div className="flex-1 p-4 sm:p-6 space-y-6 bg-background min-h-screen overflow-y-auto">
      {/* Header with Support Link */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Billing & Subscription</h1>
          <p className="text-slate-300 text-xs sm:text-sm mt-2">
            Manage your subscription, payment methods, and billing history
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Role Badge */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 border border-white/10 rounded-full">
            <Shield className="h-3 w-3 text-[#B58342]" />
            <span className="text-white/60 text-[10px] font-semibold uppercase tracking-wider">{getRoleLabel(billingUser.role)}</span>
          </div>
          <button
            onClick={() => setIsSupportDrawerOpen(true)}
            className="flex items-center gap-2 px-3 py-2 bg-white/5 border border-slate-600/30 rounded-lg text-slate-300 hover:bg-white/10 hover:border-slate-500 transition-all text-xs sm:text-sm whitespace-nowrap"
          >
            <Headphones className="h-4 w-4" />
            <span className="hidden sm:inline">Need help?</span>
          </button>
        </div>
      </div>

      {/* Demo: Role Switcher (remove in production) */}
      <div className="bg-amber-500/5 border border-amber-500/15 rounded-xl p-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-amber-400/70 text-[10px] font-bold uppercase tracking-wider">Demo: Switch Role</span>
        </div>
        <div className="flex gap-2">
          {(['viewer', 'billing_admin', 'super_admin'] as BillingRole[]).map((role) => (
            <button
              key={role}
              onClick={() => handleRoleSwitch(role)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                billingUser.role === role
                  ? 'bg-[#B58342] text-white'
                  : 'bg-white/5 text-white/50 hover:bg-white/10'
              }`}
            >
              {getRoleLabel(role)}
            </button>
          ))}
        </div>
      </div>

      {/* Billing Agreement - Primary Section */}
      <Card className="bg-white/5 backdrop-blur-xl border-[3px] border-[#B58342] shadow-2xl">
        <CardHeader className="border-b border-[#B58342]/20 pb-5 sm:pb-6 p-5 sm:p-7">
          <CardTitle className="text-white text-2xl sm:text-4xl flex items-center gap-3">
            <CreditCard className="h-7 w-7 sm:h-10 sm:w-10 text-[#B58342]" />
            Billing Agreement
          </CardTitle>
          <CardDescription className="text-slate-400 mt-2 sm:mt-3 text-sm sm:text-base">
            Active subscription managed through Zoho Subscriptions
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-7 pb-7 sm:pt-9 sm:pb-9 p-5 sm:p-7">
          {/* PEPM Rate - Dominant */}
          <div className="mb-8">
            <p className="text-slate-400 text-sm mb-2">Price per employee</p>
            <div className="flex items-baseline gap-2">
              <span className="text-5xl sm:text-6xl font-bold text-[#B58342]">₹75</span>
              <span className="text-slate-400 text-lg sm:text-xl">/ employee / month</span>
            </div>
          </div>

          {/* Grid of Billing Details */}
          <div className="grid sm:grid-cols-2 gap-6 mb-8">
            <div>
              <p className="text-slate-400 text-sm mb-2">Active employees (billed count)</p>
              <p className="text-3xl sm:text-4xl font-bold text-white">{activeEmployees}</p>
              <p className="text-slate-500 text-xs mt-1">As of Jan 9, 2026</p>
            </div>
            <div>
              <p className="text-slate-400 text-sm mb-2">Billing frequency</p>
              <p className="text-3xl sm:text-4xl font-bold text-white capitalize">{billingCycle}</p>
              <p className="text-slate-500 text-xs mt-1">Can be adjusted below</p>
            </div>
          </div>

          {/* Next Billing Info */}
          <div className="bg-black/40 rounded-lg p-5 border border-[#B58342]/30 mb-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="text-slate-400 text-sm mb-1">Next billing date</p>
                <p className="text-xl sm:text-2xl font-bold text-white">Feb 9, 2026</p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-slate-400 text-sm mb-1">Estimated next invoice</p>
                <p className="text-3xl sm:text-4xl font-bold text-[#B58342]">₹{(activeEmployees * pepmRate).toLocaleString()}</p>
                <p className="text-slate-500 text-xs mt-1">{activeEmployees} employees × ₹{pepmRate}</p>
              </div>
            </div>
          </div>

          {/* Action Button — role-gated */}
          {canModify ? (
            <Button className="w-full sm:w-auto bg-primary hover:bg-primary/90 transition-colors duration-200 text-white h-11 px-6 text-base">
              Request billing adjustment
            </Button>
          ) : (
            <div className="relative group w-full sm:w-auto">
              <Button disabled className="w-full sm:w-auto bg-white/5 text-white/30 h-11 px-6 text-base cursor-not-allowed border border-white/10">
                Request billing adjustment
              </Button>
              <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 hidden group-hover:block w-48 p-2 bg-[#111] border border-white/10 rounded-lg text-[10px] text-white/70 text-center z-50 shadow-xl">
                You don&apos;t have permission to perform this action. Contact your Super Admin.
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Intelligence Usage — Usage-based billing visibility */}
      <Card id="intelligence-usage" className="bg-white/5 backdrop-blur-xl border border-[#B58342]/20 shadow-xl">
        <CardHeader className="border-b border-[#B58342]/20 py-4 px-5 sm:px-6">
          <CardTitle className="text-white text-lg sm:text-xl">Intelligence Usage</CardTitle>
          <CardDescription className="text-slate-400 text-xs sm:text-sm mt-1 leading-relaxed">
            Usage associated with organizational intelligence processing during the current billing cycle.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-5 pb-5 px-5 sm:px-6">
          {usageLoading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center justify-between py-3">
                  <div className="h-4 w-40 bg-white/5 rounded animate-pulse" />
                  <div className="h-4 w-24 bg-white/5 rounded animate-pulse" />
                </div>
              ))}
            </div>
          ) : usageData ? (
            <div className="overflow-x-auto -mx-5 sm:mx-0">
              <table className="w-full min-w-[400px]">
                <thead>
                  <tr className="border-b border-white/5">
                    <th className="text-left text-slate-500 font-medium pb-3 text-xs uppercase tracking-wider px-5 sm:px-0">Metric</th>
                    <th className="text-right text-slate-500 font-medium pb-3 text-xs uppercase tracking-wider px-5 sm:px-0">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {/* Minutes Processed */}
                  <tr>
                    <td className="py-4 text-slate-300 text-sm px-5 sm:px-0">
                      <span className="inline-flex items-center gap-1.5">
                        Minutes Processed (Current Cycle)
                        <span
                          className="relative inline-flex"
                          onMouseEnter={() => setShowUsageTooltip(true)}
                          onMouseLeave={() => setShowUsageTooltip(false)}
                        >
                          <Info className="h-3.5 w-3.5 text-slate-500 hover:text-[#B58342] cursor-help transition-colors" />
                          {showUsageTooltip && (
                            <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 p-2.5 bg-[#111] border border-white/10 rounded-lg text-[10px] text-white/70 text-center z-50 shadow-xl leading-relaxed pointer-events-none">
                              Represents organizational intelligence processing usage during the current billing cycle.
                            </span>
                          )}
                        </span>
                      </span>
                    </td>
                    <td className="py-4 text-white font-semibold text-sm text-right tabular-nums px-5 sm:px-0">
                      {usageData.minutes_processed.toLocaleString()} mins
                    </td>
                  </tr>

                  {/* Usage Rate */}
                  <tr>
                    <td className="py-4 text-slate-300 text-sm px-5 sm:px-0">Usage Rate</td>
                    <td className="py-4 text-white font-semibold text-sm text-right tabular-nums px-5 sm:px-0">
                      ₹{usageData.usage_rate}/min
                    </td>
                  </tr>

                  {/* Estimated Usage Total */}
                  <tr>
                    <td className="py-4 text-slate-300 text-sm px-5 sm:px-0">Estimated Usage Total</td>
                    <td className="py-4 text-white font-semibold text-sm text-right tabular-nums px-5 sm:px-0">
                      ₹{usageData.usage_fee.toLocaleString()}
                    </td>
                  </tr>

                  {/* GST */}
                  <tr>
                    <td className="py-4 text-slate-300 text-sm px-5 sm:px-0">GST (18%)</td>
                    <td className="py-4 text-white font-semibold text-sm text-right tabular-nums px-5 sm:px-0">
                      ₹{usageData.gst_amount.toLocaleString()}
                    </td>
                  </tr>

                  {/* Estimated Invoice Total */}
                  <tr className="border-t border-[#B58342]/20">
                    <td className="py-4 text-white font-semibold text-sm px-5 sm:px-0">Estimated Invoice Total</td>
                    <td className="py-4 text-[#B58342] font-bold text-base text-right tabular-nums px-5 sm:px-0">
                      ₹{usageData.invoice_total.toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-6 text-center">
              <p className="text-slate-500 text-sm">Usage data is currently unavailable.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Billing Frequency Control */}
      <Card className="bg-white/5 backdrop-blur-xl border border-[#B58342]/20 shadow-xl">
        <CardHeader className="border-b border-[#B58342]/20 py-4 px-5 sm:px-6">
          <CardTitle className="text-white text-lg sm:text-xl">Billing Frequency</CardTitle>
          <CardDescription className="text-slate-400 text-xs sm:text-sm">
            Change how often you&apos;re billed. Changes apply from next billing cycle.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-5 pb-5 px-5 sm:px-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5">
            <button
              onClick={() => canModify && setBillingCycle('monthly')}
              disabled={!canModify}
              className={`px-4 py-3 rounded-lg font-semibold transition-all border-2 ${
                !canModify ? 'bg-black/20 border-slate-700/20 text-slate-600 cursor-not-allowed' :
                billingCycle === 'monthly'
                  ? 'bg-[#B58342] border-[#B58342] text-white shadow-lg'
                  : 'bg-black/40 border-slate-600/30 text-slate-400 hover:border-slate-500'
              }`}
            >
              <p className="text-sm sm:text-base font-bold">Monthly</p>
              <p className="text-xs mt-1 opacity-80">Standard</p>
            </button>
            <button
              onClick={() => canModify && setBillingCycle('quarterly')}
              disabled={!canModify}
              className={`px-4 py-3 rounded-lg font-semibold transition-all border-2 ${
                !canModify ? 'bg-black/20 border-slate-700/20 text-slate-600 cursor-not-allowed' :
                billingCycle === 'quarterly'
                  ? 'bg-[#B58342] border-[#B58342] text-white shadow-lg'
                  : 'bg-black/40 border-slate-600/30 text-slate-400 hover:border-slate-500'
              }`}
            >
              <p className="text-sm sm:text-base font-bold">Quarterly</p>
              <p className="text-xs mt-1 opacity-80">Every 3 months</p>
            </button>
            <button
              onClick={() => canModify && setBillingCycle('yearly')}
              disabled={!canModify}
              className={`px-4 py-3 rounded-lg font-semibold transition-all border-2 ${
                !canModify ? 'bg-black/20 border-slate-700/20 text-slate-600 cursor-not-allowed' :
                billingCycle === 'yearly'
                  ? 'bg-[#B58342] border-[#B58342] text-white shadow-lg'
                  : 'bg-black/40 border-slate-600/30 text-slate-400 hover:border-slate-500'
              }`}
            >
              <p className="text-sm sm:text-base font-bold">Yearly</p>
              <p className="text-xs mt-1 opacity-80">Every 12 months</p>
            </button>
          </div>

          {/* Preview of changes */}
          <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
            <p className="text-blue-300 text-sm font-semibold mb-2">Preview: {billingCycle.charAt(0).toUpperCase() + billingCycle.slice(1)} billing</p>
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-slate-300">Invoice amount</span>
              <span className="text-white font-bold">
                ₹{(activeEmployees * pepmRate * (billingCycle === 'monthly' ? 1 : billingCycle === 'quarterly' ? 3 : 12)).toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs sm:text-sm mt-2">
              <span className="text-slate-300">Billed every</span>
              <span className="text-white font-semibold">
                {billingCycle === 'monthly' ? '1 month' : billingCycle === 'quarterly' ? '3 months' : '12 months'}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Billing Summary — Combined invoice breakdown */}
      <Card id="billing-summary" className="bg-white/5 backdrop-blur-xl border border-[#B58342]/20 shadow-xl">
        <CardHeader className="border-b border-[#B58342]/20 py-4 px-5 sm:px-6">
          <CardTitle className="text-white text-lg sm:text-xl">Billing Summary</CardTitle>
          <CardDescription className="text-slate-400 text-xs sm:text-sm">
            Combined invoice breakdown for the current billing cycle
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-5 pb-5 px-5 sm:px-6">
          {/* Billing Basis — Employee + PEPM */}
          <div className="grid sm:grid-cols-3 gap-5 mb-6">
            <div className="bg-black/40 rounded-lg p-5 border border-slate-600/30">
              <p className="text-slate-400 text-xs mb-2">Billable employees</p>
              <p className="text-4xl font-bold text-white mb-1">{activeEmployees}</p>
              <p className="text-slate-500 text-xs">Active as of Jan 9, 2026</p>
            </div>
            <div className="bg-black/40 rounded-lg p-5 border border-slate-600/30">
              <p className="text-slate-400 text-xs mb-2">Rate per employee</p>
              <p className="text-4xl font-bold text-[#B58342] mb-1">₹{pepmRate}</p>
              <p className="text-slate-500 text-xs">Per employee / month</p>
            </div>
            <div className="bg-black/40 rounded-lg p-5 border border-slate-600/30">
              <p className="text-slate-400 text-xs mb-2">Platform License</p>
              <p className="text-4xl font-bold text-white mb-1">₹{(activeEmployees * pepmRate).toLocaleString()}</p>
              <p className="text-slate-400 text-xs">{activeEmployees} × ₹{pepmRate}</p>
            </div>
          </div>

          {/* Combined Invoice Breakdown */}
          <div className="bg-black/40 rounded-lg border border-[#B58342]/30 overflow-hidden">
            <div className="px-5 py-3 border-b border-white/5">
              <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Invoice Breakdown</p>
            </div>
            <div className="divide-y divide-white/[0.04]">
              <div className="flex items-center justify-between px-5 py-3.5">
                <span className="text-slate-300 text-sm">Platform License</span>
                <span className="text-white font-semibold text-sm tabular-nums">
                  {billingSummary ? `₹${billingSummary.platform_fee.toLocaleString()}` : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between px-5 py-3.5">
                <span className="text-slate-300 text-sm">Intelligence Usage</span>
                <span className="text-white font-semibold text-sm tabular-nums">
                  ₹{billingSummary ? billingSummary.usage_fee.toLocaleString() : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between px-5 py-3.5">
                <span className="text-slate-300 text-sm">GST (18%)</span>
                <span className="text-white font-semibold text-sm tabular-nums">
                  ₹{billingSummary ? billingSummary.gst_amount.toLocaleString() : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-[#B58342]/10 to-transparent">
                <span className="text-white font-semibold text-sm">Final Invoice Total</span>
                <span className="text-[#B58342] font-bold text-lg tabular-nums">
                  ₹{billingSummary ? billingSummary.invoice_total.toLocaleString() : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Last Billing Cycle Info */}
          <div className="mt-5 bg-blue-500/5 border border-blue-500/20 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Calendar className="h-5 w-5 text-blue-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-blue-300 text-sm font-semibold mb-1">Last billing cycle</p>
                <p className="text-slate-300 text-xs">
                  Billed {activeEmployees} employees on Jan 9, 2026 for ₹{(activeEmployees * pepmRate).toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Payment Methods - Primary & Backup */}
      <Card className="bg-white/5 backdrop-blur-xl border border-[#B58342]/20 shadow-xl">
        <CardHeader className="border-b border-[#B58342]/20 py-4 px-5 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="text-white text-lg sm:text-xl flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-[#B58342]" />
                Payment Methods
              </CardTitle>
              <CardDescription className="text-slate-400 text-xs sm:text-sm mt-1">
                Primary method is charged automatically. Backup is used if primary fails.
              </CardDescription>
            </div>
            {canUpdatePayment ? (
              <Button
                variant="outline"
                onClick={() => setShowAddPayment(!showAddPayment)}
                className="border-[#B58342] text-[#B58342] hover:bg-[#B58342]/10 w-full sm:w-auto text-sm h-10"
              >
                {showAddPayment ? 'Cancel' : 'Add payment method'}
              </Button>
            ) : (
              <div className="relative group w-full sm:w-auto">
                <Button
                  variant="outline"
                  disabled
                  className="border-white/10 text-white/30 w-full sm:w-auto text-sm h-10 cursor-not-allowed"
                >
                  Add payment method
                </Button>
                <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 hidden group-hover:block w-48 p-2 bg-[#111] border border-white/10 rounded-lg text-[10px] text-white/70 text-center z-50 shadow-xl">
                  You don&apos;t have permission to add payment methods. Contact your Billing Admin or Super Admin.
                </div>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-5 pb-5 px-5 sm:px-6 space-y-4">
          {/* Add Payment Method Form */}
          {showAddPayment && canUpdatePayment && (
            <div className="bg-blue-500/5 border border-blue-500/20 rounded-xl p-5 animate-in slide-in-from-top-2 duration-300">
              {addPaymentSuccess ? (
                <div className="flex items-center gap-3 py-2">
                  <Check className="h-5 w-5 text-green-400" />
                  <div>
                    <p className="text-green-400 font-semibold text-sm">Payment method added successfully</p>
                    <p className="text-white/40 text-xs mt-0.5">Your new card has been saved as a backup method.</p>
                  </div>
                </div>
              ) : (
                <>
                  <h4 className="text-white font-semibold text-sm mb-4">Add New Payment Method</h4>
                  <div className="grid sm:grid-cols-2 gap-4 mb-4">
                    <div>
                      <label className="text-slate-400 text-xs mb-1.5 block">Card number</label>
                      <input
                        type="text"
                        value={newCardNumber}
                        onChange={(e) => {
                          const v = e.target.value.replace(/\D/g, '').slice(0, 16)
                          setNewCardNumber(v.replace(/(.{4})/g, '$1 ').trim())
                        }}
                        placeholder="1234 5678 9012 3456"
                        className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-[#B58342]/50 transition-colors"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 text-xs mb-1.5 block">Expiry date</label>
                      <input
                        type="text"
                        value={newCardExpiry}
                        onChange={(e) => {
                          let v = e.target.value.replace(/\D/g, '').slice(0, 4)
                          if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2)
                          setNewCardExpiry(v)
                        }}
                        placeholder="MM/YY"
                        className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-[#B58342]/50 transition-colors"
                      />
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <Button
                      onClick={() => {
                        if (!newCardNumber.trim() || !newCardExpiry.trim()) return
                        addBillingActivity('Payment method added', `New card ending ••${newCardNumber.replace(/\s/g, '').slice(-4)}`)
                        setActivityLog(getBillingActivityLog())
                        setAddPaymentSuccess(true)
                        setTimeout(() => {
                          setShowAddPayment(false)
                          setAddPaymentSuccess(false)
                          setNewCardNumber('')
                          setNewCardExpiry('')
                        }, 2000)
                      }}
                      disabled={!newCardNumber.trim() || !newCardExpiry.trim()}
                      className="bg-primary hover:bg-primary/90 transition-colors duration-200 text-white text-sm h-10 px-6 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Save payment method
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setShowAddPayment(false)
                        setNewCardNumber('')
                        setNewCardExpiry('')
                      }}
                      className="border-white/10 text-white/60 hover:bg-white/5 text-sm h-10 px-4"
                    >
                      Cancel
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}
          {/* Primary Payment Method */}
          <div className="bg-gradient-to-br from-[#B58342]/10 to-[#B58342]/5 border-2 border-[#B58342]/40 rounded-lg p-4">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="bg-[#B58342] text-white text-xs font-bold px-2 py-1 rounded">PRIMARY</span>
              </div>
              <button className="text-slate-400 hover:text-white text-xs">Edit</button>
            </div>
            <div className="flex items-center gap-4">
              <div className="w-12 h-9 bg-gradient-to-r from-slate-600 to-slate-700 rounded flex items-center justify-center flex-shrink-0">
                <CreditCard className="h-5 w-5 text-slate-300" />
              </div>
              <div className="flex-1">
                <p className="text-white font-semibold text-sm sm:text-base">Visa •••• 1499</p>
                <p className="text-slate-400 text-xs">Expires 12/2025</p>
              </div>
              <Check className="h-5 w-5 text-green-400 flex-shrink-0" />
            </div>
          </div>

          {/* Backup Payment Method */}
          <div className="bg-black/40 border border-slate-600/30 rounded-lg p-4">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="bg-slate-600 text-slate-300 text-xs font-bold px-2 py-1 rounded">BACKUP</span>
              </div>
              <button className="text-slate-400 hover:text-white text-xs">Edit</button>
            </div>
            <div className="flex items-center gap-4">
              <div className="w-12 h-9 bg-gradient-to-r from-slate-600 to-slate-700 rounded flex items-center justify-center flex-shrink-0">
                <CreditCard className="h-5 w-5 text-slate-300" />
              </div>
              <div className="flex-1">
                <p className="text-white font-semibold text-sm sm:text-base">Mastercard •••• 8832</p>
                <p className="text-slate-400 text-xs">Expires 08/2026</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Payment Terms - Enterprise Only (Read-only) */}
      <Card className="bg-white/5 backdrop-blur-xl border border-[#B58342]/20 shadow-xl">
        <CardHeader className="border-b border-[#B58342]/20 py-4 px-5 sm:px-6">
          <CardTitle className="text-white text-lg sm:text-xl">Payment Terms</CardTitle>
          <CardDescription className="text-slate-400 text-xs sm:text-sm">
            Enterprise billing agreement terms (view only)
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-5 pb-5 px-5 sm:px-6">
          <div className="grid sm:grid-cols-2 gap-5">
            {/* Payment Method Type */}
            <div>
              <p className="text-slate-400 text-xs mb-2">Payment method</p>
              <p className="text-white font-semibold text-base">Invoice-based</p>
              <p className="text-slate-500 text-xs mt-1">Manual invoice processing</p>
            </div>

            {/* Payment Terms */}
            <div>
              <p className="text-slate-400 text-xs mb-2">Payment terms</p>
              <p className="text-white font-semibold text-base">Net 30</p>
              <p className="text-slate-500 text-xs mt-1">Payment due 30 days after invoice</p>
            </div>

            {/* Billing Contact */}
            <div>
              <p className="text-slate-400 text-xs mb-2">Billing contact</p>
              <p className="text-white font-semibold text-base">finance@company.com</p>
              <p className="text-slate-500 text-xs mt-1">Primary billing email</p>
            </div>

            {/* Account Manager */}
            <div>
              <p className="text-slate-400 text-xs mb-2">Account manager</p>
              <p className="text-white font-semibold text-base">Priya Sharma</p>
              <p className="text-slate-500 text-xs mt-1">priya.sharma@mindpex.com</p>
            </div>
          </div>

          {/* Notice */}
          <div className="mt-5 bg-blue-500/5 border border-blue-500/20 rounded-lg p-4">
            <p className="text-blue-300 text-xs">
              To modify payment terms or billing contact, please reach out to your account manager or email billing@mindpex.com
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Invoices - With Filters */}
      <Card className="bg-white/5 backdrop-blur-xl border border-[#B58342]/20 shadow-xl">
        <CardHeader className="border-b border-[#B58342]/20 py-4 px-5 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="text-white text-lg sm:text-xl">Invoices</CardTitle>
              <button
                onClick={() => setIsSupportDrawerOpen(true)}
                className="text-slate-400 hover:text-[#B58342] text-xs mt-1 flex items-center gap-1"
              >
                <Headphones className="h-3 w-3" />
                Need help with an invoice?
              </button>
            </div>
            <Button
              variant="outline"
              className="border-[#B58342] text-[#B58342] hover:bg-[#B58342]/10 w-full sm:w-auto text-sm h-10"
            >
              Download all invoices
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-5 pb-5 px-5 sm:px-6">
          {/* Date Range Filter */}
          <div className="mb-5 flex flex-col sm:flex-row gap-3">
            <select className="bg-black/40 border border-slate-600/30 rounded-lg px-4 py-2 text-white text-sm flex-1 sm:flex-none focus:outline-none focus:border-[#B58342]">
              <option>Last 3 months</option>
              <option>Last 6 months</option>
              <option>Last 12 months</option>
              <option>All time</option>
            </select>
            <select className="bg-black/40 border border-slate-600/30 rounded-lg px-4 py-2 text-white text-sm flex-1 sm:flex-none focus:outline-none focus:border-[#B58342]">
              <option>All statuses</option>
              <option>Paid</option>
              <option>Pending</option>
              <option>Overdue</option>
            </select>
          </div>

          {/* Invoices Table */}
          <div className="overflow-x-auto -mx-5 sm:mx-0">
            <table className="w-full min-w-[500px]">
              <thead>
                <tr className="border-b border-[#B58342]/20">
                  <th className="text-left text-slate-400 font-semibold pb-3 text-xs sm:text-sm px-5 sm:px-0">Invoice Date</th>
                  <th className="text-left text-slate-400 font-semibold pb-3 text-xs sm:text-sm px-5 sm:px-0">Amount</th>
                  <th className="text-left text-slate-400 font-semibold pb-3 text-xs sm:text-sm px-5 sm:px-0">Employees</th>
                  <th className="text-left text-slate-400 font-semibold pb-3 text-xs sm:text-sm px-5 sm:px-0">Status</th>
                  <th className="text-left text-slate-400 font-semibold pb-3 text-xs sm:text-sm px-5 sm:px-0">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B58342]/10">
                <tr>
                  <td className="py-3 text-slate-300 text-xs sm:text-sm px-5 sm:px-0">Jan 9, 2026</td>
                  <td className="py-3 text-white font-semibold text-xs sm:text-sm px-5 sm:px-0">₹18,525</td>
                  <td className="py-3 text-slate-400 text-xs sm:text-sm px-5 sm:px-0">247</td>
                  <td className="py-3 px-5 sm:px-0">
                    <span className="bg-green-500/20 text-green-400 px-2 py-1 rounded-full text-xs font-semibold">Paid</span>
                  </td>
                  <td className="py-3 px-5 sm:px-0">
                    <button className="text-[#B58342] text-xs hover:underline font-semibold">
                      Download PDF
                    </button>
                  </td>
                </tr>
                <tr>
                  <td className="py-3 text-slate-300 text-xs sm:text-sm px-5 sm:px-0">Dec 9, 2025</td>
                  <td className="py-3 text-white font-semibold text-xs sm:text-sm px-5 sm:px-0">₹18,300</td>
                  <td className="py-3 text-slate-400 text-xs sm:text-sm px-5 sm:px-0">244</td>
                  <td className="py-3 px-5 sm:px-0">
                    <span className="bg-green-500/20 text-green-400 px-2 py-1 rounded-full text-xs font-semibold">Paid</span>
                  </td>
                  <td className="py-3 px-5 sm:px-0">
                    <button className="text-[#B58342] text-xs hover:underline font-semibold">
                      Download PDF
                    </button>
                  </td>
                </tr>
                <tr>
                  <td className="py-3 text-slate-300 text-xs sm:text-sm px-5 sm:px-0">Nov 9, 2025</td>
                  <td className="py-3 text-white font-semibold text-xs sm:text-sm px-5 sm:px-0">₹17,925</td>
                  <td className="py-3 text-slate-400 text-xs sm:text-sm px-5 sm:px-0">239</td>
                  <td className="py-3 px-5 sm:px-0">
                    <span className="bg-green-500/20 text-green-400 px-2 py-1 rounded-full text-xs font-semibold">Paid</span>
                  </td>
                  <td className="py-3 px-5 sm:px-0">
                    <button className="text-[#B58342] text-xs hover:underline font-semibold">
                      Download PDF
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Danger Zone — Super Admin only */}
      <DangerZone
        disabled={!canCancel}
        disabledReason={`Only Super Admins can perform critical billing actions. Your role: ${getRoleLabel(billingUser.role)}`}
        actions={[
          {
            id: 'pause',
            label: 'Pause Billing',
            description: 'Temporarily suspend all billing. Service continues for 30 days.',
            confirmText: 'PAUSE',
            impactWarning: 'Billing will be paused immediately. Your service will continue to work for 30 days. After that, access will be restricted until billing is resumed.',
            onConfirm: () => {
              addBillingActivity('Billing paused', 'Temporary pause initiated')
              setActivityLog(getBillingActivityLog())
            }
          },
          {
            id: 'cancel',
            label: 'Cancel Subscription',
            description: 'Permanently cancel your Mindpex subscription.',
            confirmText: 'CANCEL',
            impactWarning: 'Your subscription will be cancelled at the end of the current billing period. You will lose access to all analytics, intervention data, and historical insights. This action cannot be undone.',
            onConfirm: () => {
              addBillingActivity('Subscription cancelled', 'Effective end of billing period')
              setActivityLog(getBillingActivityLog())
            }
          },
          {
            id: 'remove_payment',
            label: 'Remove Payment Method',
            description: 'Remove all saved payment methods from your account.',
            confirmText: 'REMOVE',
            impactWarning: 'All payment methods will be removed. Your next invoice will fail unless a new payment method is added before the billing date.',
            onConfirm: () => {
              addBillingActivity('Payment method removed', 'All payment methods cleared')
              setActivityLog(getBillingActivityLog())
            }
          }
        ]}
      />

      {/* Billing Activity Log */}
      <Card className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-xl">
        <CardHeader className="border-b border-white/5 py-4 px-5 sm:px-6">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-white/40" />
            <CardTitle className="text-white text-lg">Billing Activity</CardTitle>
          </div>
          <CardDescription className="text-slate-500 text-xs">All billing actions are logged for audit compliance</CardDescription>
        </CardHeader>
        <CardContent className="pt-4 pb-5 px-5 sm:px-6">
          <div className="space-y-3">
            {activityLog.length === 0 ? (
              <p className="text-white/30 text-sm text-center py-6">No billing activity recorded yet.</p>
            ) : (
              activityLog.slice(0, 10).map((entry) => (
                <div key={entry.id} className="flex items-start justify-between p-3 bg-black/20 border border-white/5 rounded-xl">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <User className="h-3.5 w-3.5 text-white/30" />
                    </div>
                    <div>
                      <p className="text-white/80 text-sm font-medium">{entry.action}</p>
                      <p className="text-white/40 text-xs mt-0.5">
                        {entry.user} · <span className="text-white/30">{getRoleLabel(entry.userRole)}</span>
                      </p>
                      {entry.details && <p className="text-white/30 text-[10px] mt-1">{entry.details}</p>}
                    </div>
                  </div>
                  <span className="text-white/20 text-[10px] flex-shrink-0 tabular-nums">
                    {new Date(entry.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </span>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Billing Support */}
      <Card className="bg-white/5 backdrop-blur-xl border border-slate-600/20 shadow-xl">
        <CardContent className="pt-5 pb-5 px-5 sm:px-6">
          <p className="text-slate-400 text-sm mb-4">Need help with your billing?</p>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => setIsSupportDrawerOpen(true)}
              className="flex-1 px-4 py-2 bg-black/40 border border-slate-600/30 rounded-lg text-slate-300 hover:bg-white/5 hover:border-slate-500 transition-all text-sm"
            >
              Contact billing support
            </button>
            <button className="flex-1 px-4 py-2 bg-black/40 border border-slate-600/30 rounded-lg text-slate-300 hover:bg-white/5 hover:border-slate-500 transition-all text-sm">
              Request billing review
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Support Drawer */}
      <Suspense fallback={null}>
        <SupportDrawer
          isOpen={isSupportDrawerOpen}
          onClose={() => setIsSupportDrawerOpen(false)}
          context={{
            page: 'Billing & Subscription',
            section: 'Invoices',
            orgId: 'demo-org-001',
            userId: 'demo-user-001'
          }}
        />
      </Suspense>
    </div>
  )
}
