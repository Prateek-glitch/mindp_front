/**
 * Mindpex Role-Based Access Control (RBAC)
 * 
 * Three billing roles:
 * - viewer:       Can see billing page, invoices. CANNOT modify anything.
 * - billing_admin: Can update payment method, change plan, download invoices.
 * - super_admin:   Can cancel subscription, pause billing, change pricing agreements.
 * 
 * UI restrictions are NOT security — backend must enforce the same rules.
 */

export type BillingRole = 'viewer' | 'billing_admin' | 'super_admin'

export interface BillingUser {
  id: string
  name: string
  email: string
  role: BillingRole
}

// Permission matrix
const PERMISSIONS: Record<string, BillingRole[]> = {
  // Viewing
  'billing.view':              ['viewer', 'billing_admin', 'super_admin'],
  'billing.view_invoices':     ['viewer', 'billing_admin', 'super_admin'],
  'billing.download_invoices': ['viewer', 'billing_admin', 'super_admin'],

  // Billing Admin actions
  'billing.update_payment':    ['billing_admin', 'super_admin'],
  'billing.change_plan':       ['billing_admin', 'super_admin'],
  'billing.change_frequency':  ['billing_admin', 'super_admin'],
  'billing.request_adjustment':['billing_admin', 'super_admin'],

  // Super Admin ONLY — critical/destructive actions
  'billing.cancel_subscription': ['super_admin'],
  'billing.pause_billing':       ['super_admin'],
  'billing.remove_payment':      ['super_admin'],
}

/**
 * Check if a role has permission for an action.
 */
export function hasPermission(role: BillingRole, action: string): boolean {
  const allowedRoles = PERMISSIONS[action]
  if (!allowedRoles) return false
  return allowedRoles.includes(role)
}

/**
 * Get the display label for a role.
 */
export function getRoleLabel(role: BillingRole): string {
  switch (role) {
    case 'viewer': return 'Viewer'
    case 'billing_admin': return 'Billing Admin'
    case 'super_admin': return 'Super Admin'
  }
}

/**
 * Get the current billing user from localStorage.
 * In production, this comes from your auth provider / JWT.
 */
export function getCurrentBillingUser(): BillingUser {
  if (typeof window === 'undefined') {
    return { id: 'system', name: 'System', email: '', role: 'viewer' }
  }

  const savedRole = localStorage.getItem('mindpex_billing_role') as BillingRole | null
  const userEmail = localStorage.getItem('userEmail') || 'admin@company.com'

  return {
    id: userEmail,
    name: userEmail.split('@')[0].replace(/\./g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
    email: userEmail,
    role: savedRole || 'super_admin', // Default to super_admin for demo
  }
}

/**
 * Set billing role (demo/testing purposes).
 */
export function setBillingRole(role: BillingRole): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('mindpex_billing_role', role)
  }
}

// Activity log types
export interface BillingActivityEntry {
  id: string
  action: string
  user: string
  userRole: BillingRole
  timestamp: string
  details?: string
}

/**
 * Get billing activity log from localStorage.
 */
export function getBillingActivityLog(): BillingActivityEntry[] {
  if (typeof window === 'undefined') return []
  const saved = localStorage.getItem('mindpex_billing_activity')
  if (saved) return JSON.parse(saved)

  // Seed with demo entries
  const demoEntries: BillingActivityEntry[] = [
    { id: '1', action: 'Payment method updated', user: 'Priya Sharma', userRole: 'billing_admin', timestamp: new Date(Date.now() - 86400000 * 3).toISOString(), details: 'Changed primary card to Visa ••1499' },
    { id: '2', action: 'Billing frequency changed', user: 'Aryaman M.', userRole: 'super_admin', timestamp: new Date(Date.now() - 86400000 * 7).toISOString(), details: 'Monthly → Quarterly' },
    { id: '3', action: 'Invoice downloaded', user: 'Rahul Dev', userRole: 'viewer', timestamp: new Date(Date.now() - 86400000 * 12).toISOString(), details: 'Invoice #INV-2026-001' },
  ]
  return demoEntries
}

/**
 * Add entry to billing activity log.
 */
export function addBillingActivity(action: string, details?: string): void {
  const user = getCurrentBillingUser()
  const log = getBillingActivityLog()
  const entry: BillingActivityEntry = {
    id: Date.now().toString(),
    action,
    user: user.name,
    userRole: user.role,
    timestamp: new Date().toISOString(),
    details,
  }
  log.unshift(entry)
  if (typeof window !== 'undefined') {
    localStorage.setItem('mindpex_billing_activity', JSON.stringify(log.slice(0, 50)))
  }
}
