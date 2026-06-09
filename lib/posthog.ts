/**
 * Mindpex PostHog Analytics — Core Library
 * 
 * Event Naming Convention: verb_object (snake_case, human-readable)
 * Rule: "If this metric changes, will we take action?" → If no, don't track.
 * 
 * North Star Metric: "Insights that lead to action"
 * 
 * Core Funnel: Login → Dashboard View → Insight Click → Action Taken
 */

import posthog from 'posthog-js'

// ─── Configuration ───────────────────────────────────────────────
const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY || ''
const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://app.posthog.com'

let isInitialized = false

/**
 * Initialize PostHog. Call once at app root.
 * Gracefully no-ops if key is missing (dev/staging safety).
 */
export function initPostHog(): void {
  if (typeof window === 'undefined') return
  if (isInitialized) return
  if (!POSTHOG_KEY) {
    console.warn('[Mindpex Analytics] NEXT_PUBLIC_POSTHOG_KEY not set — analytics disabled')
    return
  }

  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_HOST,
    capture_pageview: true,
    capture_pageleave: true,
    autocapture: false, // Intentional: we only track decision-driving events
    persistence: 'localStorage+cookie',
    session_recording: {
      maskAllInputs: true, // Privacy: mask all input fields in session recordings
      recordCrossOriginIframes: true,
    },
    loaded: (ph: any) => {
      // In development, opt-out UNLESS debug override is set.
      // To enable capturing in dev, run in browser console:
      //   localStorage.setItem('posthog_debug', 'true')
      // Then reload.
      if (process.env.NODE_ENV === 'development') {
        const debugOverride = typeof window !== 'undefined' && localStorage.getItem('posthog_debug') === 'true'
        if (debugOverride) {
          ph.opt_in_capturing()
          ph.debug()
          console.info('[Mindpex Analytics] PostHog loaded (DEV DEBUG MODE — capturing ENABLED)')
        } else {
          ph.opt_out_capturing()
          console.info('[Mindpex Analytics] PostHog loaded (dev mode — capturing disabled. Set localStorage posthog_debug=true to enable)')
        }
      } else {
        console.info('[Mindpex Analytics] PostHog initialized successfully')
      }
    },
  })

  isInitialized = true
}

/**
 * Get the raw PostHog instance (for advanced use).
 */
export function getPostHog() {
  return posthog
}

// ─── User Identification ─────────────────────────────────────────

export interface MindpexUser {
  id: string
  email: string
  company?: string
  role?: 'HR' | 'Manager' | 'Admin' | 'Executive' | string
  plan?: string
  companySize?: string
}

/**
 * Identify a user after login. This ties ALL future events to this person.
 * Without this, analytics data is garbage.
 */
export function identifyUser(user: MindpexUser): void {
  if (!isInitialized || !POSTHOG_KEY) return

  posthog.identify(user.id, {
    email: user.email,
    company: user.company,
    role: user.role,
    plan: user.plan,
    company_size: user.companySize,
  })
}

/**
 * Reset identity on logout.
 */
export function resetUser(): void {
  if (!isInitialized || !POSTHOG_KEY) return
  posthog.reset()
}

// ─── Safe Capture Wrapper ────────────────────────────────────────

function capture(event: string, properties?: Record<string, any>): void {
  if (!isInitialized || !POSTHOG_KEY) return
  posthog.capture(event, {
    ...properties,
    timestamp: new Date().toISOString(),
  })
}

// ─── CORE EVENTS: Decision-Driving Only ──────────────────────────
// These events form the tracking system.
// Each answers: "If this metric changes, will we take action?"

/**
 * 1. ACTIVATION: User reaches first value moment
 */
export function trackDashboardViewed(properties?: {
  intervention_count?: number
  has_active_cases?: boolean
}): void {
  capture('dashboard_viewed', properties)
}

/**
 * 1b. INSIGHT VIEWED: User actively views an insight card/detail
 */
export function trackInsightViewed(properties: {
  insight_type: string
  intervention_id?: string
}): void {
  capture('insight_viewed', properties)
}

/**
 * 2. INSIGHT GENERATION: Core value delivery
 */
export function trackInsightGenerated(properties: {
  insight_type: 'burnout' | 'promotion' | 'satisfaction' | 'performance' | 'commute'
  risk_probability?: number
  confidence?: 'Low' | 'Medium' | 'High'
}): void {
  capture('insight_generated', properties)
}

/**
 * 3. INSIGHT ACTION: User acts on intelligence (North Star signal)
 */
export function trackActionTakenOnInsight(properties: {
  intervention_id: string
  action_type: 'started' | 'validated' | 'active' | 'closed' | 'deferred' | 'paused'
  pattern_type: string
  employee_id?: string
}): void {
  capture('action_taken_on_insight', properties)
}

/**
 * 4. EMPLOYEE PROFILE: Depth of engagement
 */
export function trackEmployeeProfileOpened(properties: {
  employee_id: string
  source: 'today_page' | 'search' | 'intervention_card' | 'insights'
}): void {
  capture('employee_profile_opened', properties)
}

/**
 * 5. RECOMMENDATION: Feature adoption signal
 */
export function trackRecommendationClicked(properties: {
  recommendation_type: 'retention_action' | 'workload_review' | 'promotion_review' | 'career_development' | 'coaching'
  intervention_id: string
}): void {
  capture('recommendation_clicked', properties)
}

/**
 * 6. STAY INTERVIEW: Core feature usage
 */
export function trackStayInterviewStarted(properties: {
  intervention_id: string
  employee_id: string
  pattern_type: string
}): void {
  capture('stay_interview_started', properties)
}

/**
 * 7. STAY INTERVIEW COMPLETION: Value delivery completion
 */
export function trackStayInterviewCompleted(properties: {
  intervention_id: string
  employee_id: string
  pattern_type: string
  validation_items_count: number
}): void {
  capture('stay_interview_completed', properties)
}

/**
 * 8. REPORT/SHARE: Output action (proves trust in the system)
 */
export function trackReportShared(properties: {
  intervention_id: string
  share_method: 'clipboard' | 'web_share'
}): void {
  capture('report_shared', properties)
}

/**
 * 9. SEARCH USED: Power-user behavior signal
 */
export function trackSearchUsed(properties: {
  query_length: number
  results_count: number
  result_clicked: boolean
}): void {
  capture('search_used', properties)
}

/**
 * 10. INSIGHTS PAGE VIEWED: Strategic engagement
 */
export function trackInsightsPageViewed(properties?: {
  pattern_count?: number
}): void {
  capture('insights_page_viewed', properties)
}

/**
 * 11. PATTERN EXPLORED: Deep engagement with analytics
 */
export function trackPatternExplored(properties: {
  pattern_id: string
  pattern_name: string
  time_horizon: '30d' | '60d' | '90d'
  employee_count: number
}): void {
  capture('pattern_explored', properties)
}

/**
 * 12. SESSION STARTED: Retention signal
 */
export function trackSessionStarted(): void {
  capture('session_started', {
    entry_path: typeof window !== 'undefined' ? window.location.pathname : '',
  })
}

/**
 * 13. LOGIN COMPLETED: Funnel start
 */
export function trackLoginCompleted(properties: {
  method: 'email' | 'sso' | 'magic_link'
}): void {
  capture('login_completed', properties)
}

/**
 * 14. LOGOUT: Session end signal
 */
export function trackLogout(): void {
  capture('logout')
}

// ─── FRICTION EVENTS: Track Pain ─────────────────────────────────
// "Retention is destroyed by friction, not lack of features."

/**
 * F1. ERROR: Something broke
 */
export function trackErrorOccurred(properties: {
  error_type: 'api_failure' | 'auth_failure' | 'data_load_error' | 'render_error' | string
  error_message?: string
  endpoint?: string
  page: string
}): void {
  capture('error_occurred', properties)
}

/**
 * F2. EMPTY STATE: User sees nothing (value gap)
 */
export function trackEmptyStateSeen(properties: {
  page: string
  empty_type: 'no_interventions' | 'no_employees' | 'no_insights' | 'no_results'
}): void {
  capture('empty_state_seen', properties)
}

/**
 * F3. SLOW LOAD: Performance issue
 */
export function trackSlowLoadExperienced(properties: {
  page: string
  load_time_ms: number
}): void {
  // Only track if genuinely slow (> 2 seconds)
  if (properties.load_time_ms > 2000) {
    capture('slow_load_experienced', properties)
  }
}

/**
 * F4. SUPPORT OPENED: User needed help (friction signal)
 */
export function trackSupportOpened(properties: {
  page: string
}): void {
  capture('support_opened', properties)
}

// ─── OUTCOME EVENTS: Track Impact (Unfair Advantage) ─────────────

/**
 * O1. EMPLOYEE RETAINED: The ultimate ROI signal
 */
export function trackEmployeeRetained(properties: {
  employee_id: string
  intervention_id: string
  pattern_type: string
  days_to_resolve: number
}): void {
  capture('employee_retained', properties)
}

/**
 * O2. ISSUE RESOLVED: Case closed with positive outcome
 */
export function trackIssueResolved(properties: {
  intervention_id: string
  resolution_type: 'retained' | 'transferred' | 'promoted' | 'accommodated'
  days_active: number
}): void {
  capture('issue_resolved', properties)
}

/**
 * O3. FOLLOW-UP RESULT: User sees impact of their action
 */
export function trackFollowUpResultSeen(properties: {
  intervention_id: string
  result_type: 'improved' | 'unchanged' | 'worsened'
}): void {
  capture('follow_up_result_seen', properties)
}

// ─── REPORT & NPS EVENTS ─────────────────────────────────────────

/**
 * R1. REPORT DOWNLOADED: User downloads a report/guide
 */
export function trackReportDownloaded(properties: {
  report_type: 'interview_guide' | 'case_summary' | 'roi_report' | string
  intervention_id?: string
}): void {
  capture('report_downloaded', properties)
}

/**
 * R2. NPS SUBMITTED: User submits Net Promoter Score
 */
export function trackNpsSubmitted(properties: {
  score: number
  feedback?: string
}): void {
  capture('nps_submitted', properties)
}

/**
 * R3. TIME TO FIRST INSIGHT: How fast user reaches value
 */
export function trackTimeToFirstInsight(properties: {
  seconds: number
}): void {
  capture('time_to_first_insight', properties)
}

// ─── PAGE TIMING HELPER ──────────────────────────────────────────

/**
 * Measure time-to-interactive for a page.
 * Usage:
 *   const end = startPageTimer('today')
 *   // ... page loads ...
 *   end() // automatically tracks if slow
 */
export function startPageTimer(pageName: string): () => void {
  const start = performance.now()
  return () => {
    const elapsed = performance.now() - start
    trackSlowLoadExperienced({ page: pageName, load_time_ms: elapsed })
  }
}

// ─── ENGAGEMENT SCORE HELPER ─────────────────────────────────────

/**
 * Calculate and set engagement score as a user property.
 * Call periodically (e.g., on each session).
 */
export function updateEngagementScore(metrics: {
  insights_viewed: number
  actions_taken: number
  employees_checked: number
}): void {
  if (!isInitialized || !POSTHOG_KEY) return

  const score = metrics.insights_viewed + (metrics.actions_taken * 3) + metrics.employees_checked
  posthog.people.set({
    engagement_score: score,
    last_engagement_update: new Date().toISOString(),
  })
}

export default posthog
