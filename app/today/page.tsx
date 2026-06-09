'use client'

import { useState, useEffect, useRef, useCallback, useMemo, lazy, Suspense, memo } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from "@/components/ui/button"
import { supabase } from '@/lib/supabase'
import { CheckCircle2, ChevronDown, ChevronUp, Clock, Shield, Headphones, Eye, Info, Search, ArrowRight, Cpu, Calendar as CalendarIcon, MessageSquare, Bell } from 'lucide-react'
import { formatDistanceToNow, format } from 'date-fns'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/dist/style.css'

// Dynamic imports for heavy modal components — only loaded when needed
const SupportDrawer = lazy(() => import('@/components/SupportDrawer'))
const StayInterviewCard = lazy(() => import('@/components/StayInterviewCard'))
// PremiumSchedulingModal is used directly inside StayInterviewCard — no need to import here
import {
  trackDashboardViewed,
  trackActionTakenOnInsight,
  trackInsightGenerated,
  trackEmployeeProfileOpened,
  trackRecommendationClicked,
  trackSearchUsed,
  trackSupportOpened,
  trackErrorOccurred,
  trackEmptyStateSeen,
  startPageTimer,
  trackInsightViewed,
  trackReportDownloaded,
  trackNpsSubmitted,
  trackTimeToFirstInsight,
} from '@/lib/posthog'
import { useIsMobile } from '@/hooks/useMediaQuery'


interface InterventionSignal {
  label: string;
  value: string;
  trend: 'up' | 'down';
  isNeutral?: boolean;
}

export interface PriorityIntervention {
  id: string
  employeeId: string
  role: string
  detectedPattern: string
  whyItMatters: string
  recommendedAction: string
  status: 'new' | 'validated' | 'active' | 'closed' | 'deferred' | 'paused'
  daysActive: number
  patternType: 'burnout' | 'promotion' | 'satisfaction' | 'performance' | 'commute'
  baselineDays: number
  generatedAt: string
  riskProbability: number
  confidence: 'Low' | 'Medium' | 'High'
  signalsUsed: number
  signals: InterventionSignal[]
  startedAt?: string // Timestamp for when the intervention was started
  validationItems?: string[] // IDs of items selected during human validation
}



// Extracted & memoized — was previously defined INSIDE render, recreated every cycle
const StatusBadge = memo(({ status }: { status: PriorityIntervention['status'] }) => {
  const config = {
    new: { label: 'NEW', classes: 'bg-white/5 text-white/40 border-white/10' },
    validated: { label: 'VALIDATED', classes: 'bg-[#B58342]/10 text-[#B58342] border-[#B58342]/20' },
    active: { label: 'ACTIVE', classes: 'bg-blue-500/10 text-blue-400 border-blue-500/20' },
    closed: { label: 'CLOSED', classes: 'bg-green-500/10 text-green-400 border-green-500/20' },
    deferred: { label: 'DEFERRED', classes: 'bg-slate-400/10 text-slate-400 border-slate-400/20' },
    paused: { label: 'PAUSED', classes: 'bg-amber-500/10 text-amber-400 border-amber-500/20' }
  }
  const current = config[status] || config.new
  return (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wider ${current.classes}`}>
      {current.label}
    </span>
  )
})
StatusBadge.displayName = 'StatusBadge'

// Stable employee name generator — moved outside component to avoid recreation
const FIRST_NAMES = ['Rajesh', 'Priya', 'Amit', 'Neha', 'Vikram', 'Anjali', 'Rahul', 'Sneha', 'Arjun', 'Pooja',
  'Karan', 'Divya', 'Rohit', 'Meera', 'Sanjay', 'Kavita', 'Nitin', 'Ritu', 'Anil', 'Shreya',
  'Deepak', 'Nisha', 'Suresh', 'Anita', 'Manoj', 'Rekha', 'Ashok', 'Sunita', 'Ravi', 'Madhuri']
const LAST_NAMES = ['Sharma', 'Patel', 'Kumar', 'Singh', 'Reddy', 'Verma', 'Gupta', 'Rao', 'Joshi', 'Nair',
  'Mehta', 'Desai', 'Kulkarni', 'Malhotra', 'Agarwal', 'Chopra', 'Bansal', 'Iyer', 'Khan', 'Das']

const getEmployeeName = (employeeNumber: number) => {
  const firstNameIndex = employeeNumber % FIRST_NAMES.length
  const lastNameIndex = Math.floor(employeeNumber / FIRST_NAMES.length) % LAST_NAMES.length
  return `${FIRST_NAMES[firstNameIndex]} ${LAST_NAMES[lastNameIndex]}`
}

const getStatusBorderColor = (intervention: PriorityIntervention) => {
  if (intervention.status === 'active') return 'border-blue-500/40'
  if (intervention.status === 'validated') return 'border-[#B58342]/40'
  return 'border-white/10'
}


export default function Dashboard() {
  const isMobile = useIsMobile()
  const startTimeRef = useRef<number>(Date.now())
  const hasTrackedTimeToFirstInsight = useRef<boolean>(false)
  const [interventions, setInterventions] = useState<PriorityIntervention[]>([])
  const [loading, setLoading] = useState(true)
  const [laterCollapsed, setLaterCollapsed] = useState(true)
  const [toast, setToast] = useState<{ message: string; color: string } | null>(null)
  const [isSupportDrawerOpen, setIsSupportDrawerOpen] = useState(false)
  const [selectedEmployee, setSelectedEmployee] = useState<any>(null)
  const [showEmployeeModal, setShowEmployeeModal] = useState(false)
  const [showActionsModal, setShowActionsModal] = useState(false)
  const [selectedIntervention, setSelectedIntervention] = useState<PriorityIntervention | null>(null)
  const [activeCase, setActiveCase] = useState<PriorityIntervention | null>(null)
  const [caseStatus, setCaseStatus] = useState<"idle" | "in_progress" | "completed">("idle")
  const [modalView, setModalView] = useState<"insight" | "intervention" | "scheduling">("insight")
  const [caseMemory, setCaseMemory] = useState<string[]>([])
  const [caseStorage, setCaseStorage] = useState<Record<string, { status: "idle" | "in_progress" | "completed", memory: string[] }>>({})
  const [searchQuery, setSearchQuery] = useState("")
  const [searchHighlightIndex, setSearchHighlightIndex] = useState(-1)
  const [searchFocused, setSearchFocused] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [validationItems, setValidationItems] = useState<string[]>([])
  const [showConfirmClose, setShowConfirmClose] = useState(false)
  const [interventionToClose, setInterventionToClose] = useState<PriorityIntervention | null>(null)
  const [isInterviewMinimized, setIsInterviewMinimized] = useState(false)
  const [scheduledInfo, setScheduledInfo] = useState<Record<string, { date: string; time: string }>>({})
  const [schedDate, setSchedDate] = useState<Date | undefined>(new Date())
  const [schedTime, setSchedTime] = useState('10:00 AM')
  const [schedReminder, setSchedReminder] = useState('30_min')
  const [schedNotes, setSchedNotes] = useState('')
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    immediate: true,
    manager: true,
    levers: true,
    highrisk: true,
    comm: true
  })

  useEffect(() => {
    setOpenSections({
      immediate: !isMobile,
      manager: !isMobile,
      levers: !isMobile,
      highrisk: !isMobile,
      comm: !isMobile
    })
  }, [isMobile])

  // Persist case storage
  useEffect(() => {
    if (activeCase) {
      setCaseStorage(prev => ({
        ...prev,
        [activeCase.id]: {
          status: caseStatus,
          memory: caseMemory
        }
      }))
    }
  }, [caseStatus, caseMemory, activeCase])

  const getDemoNonValidatedCases = (): PriorityIntervention[] => {
    const now = new Date()
    return [
      {
        id: 'demo-1001',
        employeeId: 'ID-1999',
        role: 'Innovation Strategist',
        detectedPattern: 'Sustained high effort with declining satisfaction',
        whyItMatters: 'Early catch to prevent burnout and attrition risk.',
        recommendedAction: 'Coach on workload balance and career impact.',
        status: 'new',
        daysActive: 2,
        patternType: 'burnout',
        baselineDays: 20,
        generatedAt: new Date(now.getTime() - 1000 * 60 * 60 * 24 * 2).toISOString(),
        riskProbability: 0.84,
        confidence: 'High',
        signalsUsed: 5,
        signals: [
          { label: 'Work hours', value: '+28% vs baseline', trend: 'up' },
          { label: 'Sentiment', value: '-0.5 vs baseline', trend: 'down' },
          { label: 'Meeting load', value: '+22% vs baseline', trend: 'up' },
        ]
      },
      {
        id: 'demo-1002',
        employeeId: 'ID-2000',
        role: 'Client Success Architect',
        detectedPattern: 'Declining job satisfaction following high responsibilities',
        whyItMatters: 'Retention risk in high-impact role.',
        recommendedAction: 'Open a structured career progression dialogue.',
        status: 'new',
        daysActive: 1,
        patternType: 'satisfaction',
        baselineDays: 21,
        generatedAt: new Date(now.getTime() - 1000 * 60 * 60 * 24 * 1).toISOString(),
        riskProbability: 0.72,
        confidence: 'Medium',
        signalsUsed: 4,
        signals: [
          { label: 'Engagement score', value: '-12% vs baseline', trend: 'down' },
          { label: 'Peer upward feedback', value: 'Flat', trend: 'down' },
          { label: 'Task completion', value: '-9% vs baseline', trend: 'down' },
        ]
      },
      {
        id: 'demo-1003',
        employeeId: 'ID-2001',
        role: 'Technical Program Manager',
        detectedPattern: 'Potential promotion bottleneck affecting motivation',
        whyItMatters: 'Could cause flight risk in strategic role.',
        recommendedAction: 'Evaluate and fast-track promotion path.',
        status: 'new',
        daysActive: 1,
        patternType: 'promotion',
        baselineDays: 22,
        generatedAt: now.toISOString(),
        riskProbability: 0.79,
        confidence: 'High',
        signalsUsed: 5,
        signals: [
          { label: 'Recent 1:1', value: 'No change', trend: 'down' },
          { label: 'Promotion eligibility delta', value: '-1 quarter', trend: 'down' },
          { label: 'Career satisfaction', value: '-20% vs baseline', trend: 'down' },
        ]
      }
    ]
  }

  useEffect(() => {
    const endTimer = startPageTimer('today')

    async function fetchDashboardData() {
      // Always reset local cache for this demo path so new non-validated cases show
      if (typeof window !== 'undefined') {
        localStorage.removeItem('mindpex_interventions')
      }

      // Check localStorage first for persistence across pages (masked for demo by removal)
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('mindpex_interventions')
        if (saved) {
          console.log('Loading interventions from localStorage')
          const parsed = JSON.parse(saved)
          setInterventions(parsed)
          setLoading(false)
          trackDashboardViewed({ intervention_count: parsed.length, has_active_cases: parsed.some((i: any) => i.status === 'active') })
          endTimer()
          return
        }
      }

      if (!supabase) {
        console.log('Supabase not configured, using mock data')
        const mockData = generateMockEmployees()
        const priorityInterventions = generateInterventions(mockData)
        const combined = [...getDemoNonValidatedCases(), ...priorityInterventions]
        setInterventions(combined)
        setLoading(false)
        trackDashboardViewed({ intervention_count: combined.length, has_active_cases: false })
        endTimer()
        return
      }

      let allEmployees: any[] = []
      try {
        let page = 0
        const pageSize = 1000
        let hasMore = true

        while (hasMore) {
          const { data: employees, error } = await supabase
            .from('employees')
            .select('*')
            .range(page * pageSize, (page + 1) * pageSize - 1)

          if (error) {
            console.warn('Supabase fetch error, using mock data:', error)
            trackErrorOccurred({ error_type: 'data_load_error', error_message: error.message, page: 'today' })
            allEmployees = generateMockEmployees()
            hasMore = false
            break
          }

          if (employees && employees.length > 0) {
            allEmployees = [...allEmployees, ...employees]
            page++
            hasMore = employees.length === pageSize
          } else {
            hasMore = false
          }
        }

        // If no employees found (empty DB), use mock data
        if (allEmployees.length === 0) {
          console.log('No employees found, using mock data')
          allEmployees = generateMockEmployees()
        }
      } catch (error: any) {
        console.error('Error fetching dashboard data, falling back to mock:', error)
        trackErrorOccurred({ error_type: 'data_load_error', error_message: error?.message || 'Unknown', page: 'today' })
        allEmployees = generateMockEmployees()
      } finally {
        if (allEmployees.length > 0) {
          const priorityInterventions = generateInterventions(allEmployees)
          const combined = [...getDemoNonValidatedCases(), ...priorityInterventions]
          setInterventions(combined)
          trackDashboardViewed({ intervention_count: combined.length, has_active_cases: false })
        }
        setLoading(false)
        endTimer()
      }
    }

    fetchDashboardData()
  }, [])

  // Persist interventions to localStorage whenever they change
  useEffect(() => {
    if (interventions.length > 0) {
      localStorage.setItem('mindpex_interventions', JSON.stringify(interventions))
    }
  }, [interventions])

  // Notification Reminder System
  useEffect(() => {
    const checkReminders = () => {
      if (typeof window === 'undefined') return
      
      const savedSchedules = JSON.parse(localStorage.getItem('mindpex_schedules') || '[]')
      const now = new Date()
      let updated = false
      
      savedSchedules.forEach((schedule: any) => {
        if (schedule.status === 'pending') {
          const scheduleTime = new Date(schedule.date)
          // Parse AM/PM time format safely
          const timeParts = (schedule.time || '').match(/(\d+):(\d+)\s*(AM|PM)?/i)
          if (!timeParts) return
          let hours = parseInt(timeParts[1], 10)
          const minutes = parseInt(timeParts[2], 10)
          if (timeParts[3]) {
            const period = timeParts[3].toUpperCase()
            if (period === 'PM' && hours !== 12) hours += 12
            if (period === 'AM' && hours === 12) hours = 0
          }
          if (isNaN(hours) || isNaN(minutes)) return
          scheduleTime.setHours(hours, minutes, 0, 0)
          
          let delayMs = 0
          switch(schedule.reminder) {
            case '10_min': delayMs = 10 * 60 * 1000; break
            case '30_min': delayMs = 30 * 60 * 1000; break
            case '1_hour': delayMs = 60 * 60 * 1000; break
            case '1_day': delayMs = 24 * 60 * 60 * 1000; break
          }
          
          const notifyAt = new Date(scheduleTime.getTime() - delayMs)
          
          if (now >= notifyAt) {
            // Trigger Notification with safe API check
            if (schedule.notificationsEnabled && 'Notification' in window && Notification.permission === 'granted') {
              new Notification('Mindpex Reminder', {
                body: `Scheduled interview with ${schedule.employeeName} in ${schedule.reminder.replace('_', ' ')}`,
                icon: '/favicon.ico'
              })
            }
            
            showToast(`Reminder: Interview with ${schedule.employeeName} coming up!`, 'blue')
            schedule.status = 'notified'
            updated = true
          }
        }
      })
      
      if (updated) {
        localStorage.setItem('mindpex_schedules', JSON.stringify(savedSchedules))
      }
    }

    const interval = setInterval(checkReminders, 10000) // Check every 10 seconds
    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const generateMockEmployees = () => {
    return [
      {
        EmployeeNumber: 1001,
        JobRole: 'Senior Developer',
        OverTime: 'Yes',
        WorkLifeBalance: 1,
        YearsSinceLastPromotion: 2,
        PerformanceRating: 3,
        JobSatisfaction: 3,
        DistanceFromHome: 10,
      },
      {
        EmployeeNumber: 1002,
        JobRole: 'Product Manager',
        OverTime: 'No',
        WorkLifeBalance: 3,
        YearsSinceLastPromotion: 4,
        PerformanceRating: 4,
        JobSatisfaction: 3,
        DistanceFromHome: 5,
      },
      {
        EmployeeNumber: 1003,
        JobRole: 'UX Designer',
        OverTime: 'No',
        WorkLifeBalance: 3,
        YearsSinceLastPromotion: 1,
        PerformanceRating: 3,
        JobSatisfaction: 1,
        DistanceFromHome: 8,
      },
      {
        EmployeeNumber: 1004,
        JobRole: 'Marketing Specialist',
        OverTime: 'Yes',
        WorkLifeBalance: 2,
        YearsSinceLastPromotion: 1,
        PerformanceRating: 1,
        JobSatisfaction: 2,
        DistanceFromHome: 12,
      },
      {
        EmployeeNumber: 1005,
        JobRole: 'Sales Executive',
        OverTime: 'No',
        WorkLifeBalance: 4,
        YearsSinceLastPromotion: 2,
        PerformanceRating: 3,
        JobSatisfaction: 4,
        DistanceFromHome: 45,
      },
      {
        EmployeeNumber: 1006,
        JobRole: 'Data Analyst',
        OverTime: 'Yes',
        WorkLifeBalance: 1, // Burnout
        YearsSinceLastPromotion: 1,
        PerformanceRating: 3,
        JobSatisfaction: 2,
        DistanceFromHome: 15,
      },
      {
        EmployeeNumber: 1007,
        JobRole: 'HR Manager',
        OverTime: 'No',
        WorkLifeBalance: 3,
        YearsSinceLastPromotion: 5, // Promotion overdue
        PerformanceRating: 4,
        JobSatisfaction: 3,
        DistanceFromHome: 5,
      },
      {
        EmployeeNumber: 1008,
        JobRole: 'Customer Success Lead',
        OverTime: 'Yes',
        WorkLifeBalance: 2,
        YearsSinceLastPromotion: 3,
        PerformanceRating: 3,
        JobSatisfaction: 2,
        DistanceFromHome: 22,
      },
      {
        EmployeeNumber: 1009,
        JobRole: 'Finance Analyst',
        OverTime: 'No',
        WorkLifeBalance: 2,
        YearsSinceLastPromotion: 4,
        PerformanceRating: 4,
        JobSatisfaction: 2,
        DistanceFromHome: 11,
      },
      {
        EmployeeNumber: 1010,
        JobRole: 'Engineering Manager',
        OverTime: 'Yes',
        WorkLifeBalance: 1,
        YearsSinceLastPromotion: 2,
        PerformanceRating: 4,
        JobSatisfaction: 3,
        DistanceFromHome: 7,
      },
      {
        EmployeeNumber: 1011,
        JobRole: 'Product Manager',
        OverTime: 'Yes',
        WorkLifeBalance: 1,
        YearsSinceLastPromotion: 4,
        PerformanceRating: 3,
        JobSatisfaction: 2,
        DistanceFromHome: 25,
      },
      {
        EmployeeNumber: 1012,
        JobRole: 'DevOps Engineer',
        OverTime: 'Yes',
        WorkLifeBalance: 2,
        YearsSinceLastPromotion: 3,
        PerformanceRating: 2,
        JobSatisfaction: 1,
        DistanceFromHome: 18,
      },
      {
        EmployeeNumber: 1013,
        JobRole: 'Content Writer',
        OverTime: 'No',
        WorkLifeBalance: 3,
        YearsSinceLastPromotion: 5,
        PerformanceRating: 4,
        JobSatisfaction: 2,
        DistanceFromHome: 30,
      },
    ]
  }

  const generateInterventions = (employees: any[]): PriorityIntervention[] => {
    // Variant pools per pattern type to avoid duplicate card content
    const variants: Record<string, { patterns: string[], whys: string[], actions: string[], signals: InterventionSignal[][] }> = {
      burnout: {
        patterns: [
          'Workload intensity and overtime density compounding fatigue',
          'Sustained high-effort output without corresponding recovery windows',
          'Elevated task volume intersecting with declining work-life indicators',
        ],
        whys: [
          'Engagement patterns suggest active recovery is needed before team alignment degrades.',
          'Without intervention, cumulative fatigue at this level typically escalates to disengagement within 3–4 weeks.',
          'Early workload correction has a 78% higher success rate than post-burnout recovery interventions.',
        ],
        actions: [
          'I\'d suggest initiating a quiet, low-pressure workload review to redistribute critical sprint tasks.',
          'I\'d recommend a temporary scope adjustment and a private check-in focused on sustainable pace.',
          'I\'d prioritize a 1:1 within 48 hours to co-design a realistic workload boundary.',
        ],
        signals: [
          [{ label: 'Overtime hours', value: '+28% vs baseline', trend: 'up' as const }, { label: 'Work-life balance', value: '-0.6 vs baseline', trend: 'down' as const }, { label: 'Meeting load', value: '+22% vs baseline', trend: 'up' as const }, { label: 'Sentiment shift', value: '-0.4 vs baseline', trend: 'down' as const }],
          [{ label: 'Weekly hours', value: '+32% vs baseline', trend: 'up' as const }, { label: 'Focus time', value: '-35% vs baseline', trend: 'down' as const }, { label: 'Slack response', value: '+18% delayed', trend: 'up' as const }, { label: 'PTO usage', value: '0 days in 60d', trend: 'down' as const }],
          [{ label: 'Sprint velocity', value: '-15% vs baseline', trend: 'down' as const }, { label: 'Overtime frequency', value: '+40% vs baseline', trend: 'up' as const }, { label: 'Engagement score', value: '-0.3 vs baseline', trend: 'down' as const }, { label: 'Calendar density', value: '+25% vs baseline', trend: 'up' as const }],
        ]
      },
      promotion: {
        patterns: [
          'Sustained high contribution matching promotion benchmarks without structural trajectory update',
          'Performance consistency exceeding role expectations with stagnant growth visibility',
          'High-impact delivery sustained over multiple cycles without formal recognition pathway',
        ],
        whys: [
          'High-performers without visible growth paths are 2.5x more likely to explore external offers.',
          'Stagnation signals strengthen when sustained contributions aren\'t met with proportional career movement.',
          'Proactive career alignment at this stage has the highest retention ROI across all intervention types.',
        ],
        actions: [
          'I\'d prioritize sharing a transparent career progression framework to anchor expectations.',
          'I\'d recommend a structured career trajectory meeting within 5 days to discuss promotion readiness.',
          'I\'d suggest mapping recent contributions to next-level criteria and sharing a concrete timeline.',
        ],
        signals: [
          [{ label: 'Performance rating', value: 'Exceeds (4/5)', trend: 'up' as const }, { label: 'Promotion gap', value: '+2 years overdue', trend: 'down' as const }, { label: 'Peer feedback', value: '+0.8 vs baseline', trend: 'up' as const }, { label: 'Career satisfaction', value: '-20% vs baseline', trend: 'down' as const }],
          [{ label: 'Tenure in role', value: '3.5 years', trend: 'up' as const }, { label: 'Skill match to L+1', value: '92% aligned', trend: 'up' as const }, { label: 'Growth conversations', value: '0 in 90 days', trend: 'down' as const }, { label: 'External profile activity', value: '+15% vs baseline', trend: 'up' as const }],
          [{ label: 'Project ownership', value: '+30% scope', trend: 'up' as const }, { label: 'Last promotion', value: '4+ years ago', trend: 'down' as const }, { label: 'Manager 1:1 topics', value: 'No career items', trend: 'down' as const }, { label: 'Contribution impact', value: 'Top 15% in org', trend: 'up' as const }],
        ]
      },
      satisfaction: {
        patterns: [
          'Subtle engagement and satisfaction indicator shifts over the past two sprint cycles',
          'Declining role-fit alignment emerging alongside steady task performance',
          'Gradual withdrawal from discretionary effort markers over recent weeks',
        ],
        whys: [
          'Early-stage satisfaction dips are highly responsive to proactive, small role adjustments.',
          'Addressing fit concerns before they crystallize prevents escalation to active disengagement.',
          'Satisfaction-driven attrition is the most preventable category when caught within the first 30 days.',
        ],
        actions: [
          'I\'d suggest holding a supportive, unscripted check-in focused entirely on role fit.',
          'I\'d recommend identifying 1–2 specific friction points and committing to address them within 2 weeks.',
          'I\'d prioritize an informal conversation to understand what energizes vs. drains them in their current scope.',
        ],
        signals: [
          [{ label: 'Job satisfaction', value: '-18% vs baseline', trend: 'down' as const }, { label: 'Engagement score', value: '-12% vs baseline', trend: 'down' as const }, { label: 'Peer interaction', value: '-8% vs baseline', trend: 'down' as const }, { label: 'Voluntary effort', value: 'Declining', trend: 'down' as const }],
          [{ label: 'Task completion', value: '-9% vs baseline', trend: 'down' as const }, { label: 'Meeting participation', value: '-15% vs baseline', trend: 'down' as const }, { label: 'Feedback sentiment', value: 'Flat', trend: 'down' as const }, { label: 'Initiative count', value: '-22% vs baseline', trend: 'down' as const }],
          [{ label: 'Role alignment', value: '-0.5 vs baseline', trend: 'down' as const }, { label: 'Collaboration score', value: '-10% vs baseline', trend: 'down' as const }, { label: 'Learning activity', value: 'Stalled', trend: 'down' as const }, { label: 'Check-in sentiment', value: '-0.3 vs baseline', trend: 'down' as const }],
        ]
      },
      performance: {
        patterns: [
          'Performance variance emerging alongside elevated baseline task volume',
          'Output consistency declining under sustained workload pressure',
          'Delivery quality dips correlating with insufficient support infrastructure',
        ],
        whys: [
          'Targeted support at this stage prevents permanent performance fatigue and builds long-term confidence.',
          'Performance dips caught early respond well to coaching — delayed response often triggers formal review cycles.',
          'Collaborative intervention now avoids the need for performance improvement plans later.',
        ],
        actions: [
          'I\'d recommend establishing a collaborative coaching dynamic before metrics are formalised.',
          'I\'d suggest co-creating 2–3 specific micro-goals for the next 14 days to rebuild momentum.',
          'I\'d prioritize a private support session focused on removing blockers rather than evaluating output.',
        ],
        signals: [
          [{ label: 'Performance rating', value: 'Below (2/5)', trend: 'down' as const }, { label: 'Task volume', value: '+20% vs baseline', trend: 'up' as const }, { label: 'Error rate', value: '+15% vs baseline', trend: 'up' as const }, { label: 'Manager feedback', value: 'Concern flagged', trend: 'down' as const }],
          [{ label: 'Sprint completion', value: '-25% vs baseline', trend: 'down' as const }, { label: 'Code review cycles', value: '+40% vs baseline', trend: 'up' as const }, { label: 'Deadline adherence', value: '-18% vs baseline', trend: 'down' as const }, { label: 'Support requests', value: '+30% vs baseline', trend: 'up' as const }],
          [{ label: 'Output quality', value: '-20% vs baseline', trend: 'down' as const }, { label: 'Rework frequency', value: '+35% vs baseline', trend: 'up' as const }, { label: 'Confidence score', value: '-0.4 vs baseline', trend: 'down' as const }, { label: 'Peer dependency', value: '+25% vs baseline', trend: 'up' as const }],
        ]
      },
      commute: {
        patterns: [
          'Commute pressure and physical distance markers correlating with minor engagement variance',
          'Travel friction accumulating alongside reduced in-office collaboration signals',
          'Distance-driven fatigue emerging as a latent attrition risk factor',
        ],
        whys: [
          'Flexible scheduling acts as a high-signal retention lever when commute friction peaks.',
          'Commute-related attrition is highly preventable with targeted scheduling adjustments.',
          'Physical presence friction compounds over time — early flexibility intervention prevents silent departure.',
        ],
        actions: [
          'I\'d quietly propose a trial hybrid schedule to eliminate peak travel stress.',
          'I\'d recommend a 2–3 day remote arrangement to reduce commute burden while maintaining collaboration.',
          'I\'d suggest exploring shifted core hours or a co-working space closer to their location.',
        ],
        signals: [
          [{ label: 'Commute distance', value: '25+ km daily', trend: 'up' as const }, { label: 'Late arrivals', value: '+15% vs baseline', trend: 'up' as const }, { label: 'Energy at EOD', value: '-20% vs baseline', trend: 'down' as const }, { label: 'Remote requests', value: '3 in 30 days', trend: 'up' as const }],
          [{ label: 'Travel time', value: '1.5+ hrs daily', trend: 'up' as const }, { label: 'In-office days', value: '-22% vs baseline', trend: 'down' as const }, { label: 'Collaboration score', value: '-10% vs baseline', trend: 'down' as const }, { label: 'Flexible work interest', value: 'High', trend: 'up' as const }],
          [{ label: 'Distance from home', value: '30+ km', trend: 'up' as const }, { label: 'Afternoon productivity', value: '-18% vs baseline', trend: 'down' as const }, { label: 'Commute satisfaction', value: '-0.6 vs baseline', trend: 'down' as const }, { label: 'Retention risk flag', value: 'Elevated', trend: 'up' as const }],
        ]
      }
    }

    const employeesWithRisk = employees.map(emp => {
      let risk = 0
      let patternType: PriorityIntervention['patternType'] = 'performance'

      if (emp.OverTime === 'Yes' && emp.WorkLifeBalance <= 2) {
        risk += 25
        patternType = 'burnout'
      } else if (emp.YearsSinceLastPromotion >= 3 && emp.PerformanceRating >= 3) {
        risk += 20
        patternType = 'promotion'
      } else if (emp.JobSatisfaction <= 2) {
        risk += 15
        patternType = 'satisfaction'
      } else if (emp.PerformanceRating <= 2) {
        risk += 20
        patternType = 'performance'
      } else if (emp.DistanceFromHome > 20) {
        risk += 10
        patternType = 'commute'
      }

      // Pick variant based on employee number for deterministic diversity
      const v = variants[patternType]
      const idx = (emp.EmployeeNumber || 0) % v.patterns.length

      const daysActive = Math.floor(Math.random() * 10) + 1

      return {
        ...emp,
        riskScore: risk,
        detectedPattern: v.patterns[idx],
        patternType,
        whyItMatters: v.whys[idx],
        recommendedAction: v.actions[idx],
        daysActive,
        baselineDays: Math.floor(Math.random() * 25) + 1,
        generatedAt: new Date(Date.now() - Math.floor(Math.random() * 7 * 24 * 60 * 60 * 1000)).toISOString(),
        riskProbability: (risk / 30) + (Math.random() * 0.2),
        confidence: ['Low', 'Medium', 'High'][Math.floor(Math.random() * 3)] as 'Low' | 'Medium' | 'High',
        signalsUsed: Math.floor(Math.random() * 4) + 3,
        signals: v.signals[idx]
      }
    })

    const topRisk = employeesWithRisk
      .filter(emp => emp.riskScore > 0)
      .sort((a, b) => b.riskScore - a.riskScore)
      .slice(0, 11)

    return topRisk.map(emp => ({
      id: emp.EmployeeNumber?.toString() || Math.random().toString(),
      employeeId: `ID-${emp.EmployeeNumber || 'Unknown'}`,
      role: emp.JobRole || 'Unknown Role',
      detectedPattern: emp.detectedPattern || 'Quiet monitoring of baseline markers',
      whyItMatters: emp.whyItMatters || 'Stable signal baseline. No immediate intervention suggested.',
      recommendedAction: emp.recommendedAction || 'I\'d suggest maintaining a steady, supportive baseline alignment.',
      status: 'new' as const,
      daysActive: emp.daysActive,
      patternType: emp.patternType,
      baselineDays: emp.baselineDays,
      generatedAt: emp.generatedAt,
      riskProbability: Math.min(Math.max(emp.riskProbability, 0.1), 0.95),
      confidence: emp.confidence,
      signalsUsed: emp.signalsUsed,
      signals: emp.signals
    }))
  }

  const updateInterventionStatus = async (id: string, status: 'new' | 'validated' | 'active' | 'closed') => {
    // Find the intervention to get its properties for analytics
    const intervention = interventions.find(i => i.id === id)

    setInterventions(prevInterventions => {
      const updated = prevInterventions.map(intervention => {
        if (intervention.id === id) {
          const updates: Partial<PriorityIntervention> = { status }
          if (status === 'active') {
            updates.startedAt = new Date().toISOString()
            updates.validationItems = [...validationItems]
          }
          if (status === 'closed') {
            updates.validationItems = [...validationItems]
          }
          return { ...intervention, ...updates }
        }
        return intervention
      })

      // We no longer move things to the bottom automatically here, 
      // the sorting logic will handle the groups correctly.
      return updated
    })

    // Analytics: Track action taken on insight (North Star signal)
    if (intervention) {
      trackActionTakenOnInsight({
        intervention_id: id,
        action_type: status === 'new' ? 'started' : status,
        pattern_type: intervention.patternType,
        employee_id: intervention.employeeId,
      })
    }

    if (status === 'active') {
      showToast('Intervention tracking started', 'blue')
      if (selectedIntervention && selectedIntervention.id === id) {
        setSelectedIntervention(prev => prev ? { ...prev, status, startedAt: new Date().toISOString() } : null)
      }
    } else if (status === 'validated') {
      showToast('Stay interview completed & validated', 'yellow')
      if (selectedIntervention && selectedIntervention.id === id) {
        setSelectedIntervention(prev => prev ? { ...prev, status } : null)
      }
    } else if (status === 'closed') {
      showToast('Case marked done — moved to Case History', 'green')
      if (selectedIntervention && selectedIntervention.id === id) {
        setShowActionsModal(false)
      }
    }
  }

  // Handle auto-transition to 'validated' status

  const viewEmployeeDetails = async (employeeId: string) => {
    // Analytics: Track employee profile engagement
    trackEmployeeProfileOpened({ employee_id: employeeId, source: 'today_page' })

    if (supabase) {
      try {
        const { data: employee, error } = await supabase
          .from('employees')
          .select('*')
          .eq('EmployeeNumber', employeeId)
          .single()

        if (!error && employee) {
          setSelectedEmployee(employee)
          setShowEmployeeModal(true)
        }
      } catch (error) {
        console.error('Error fetching employee details:', error)
      }
    }
  }

  const deferIntervention = (id: string) => {
    // Update status to deferred and move to end of list
    setInterventions(prevInterventions => {
      const updated = prevInterventions.map(intervention =>
        intervention.id === id ? { ...intervention, status: 'deferred' as const } : intervention
      )

      const intervention = updated.find(i => i.id === id)
      const others = updated.filter(i => i.id !== id)

      if (intervention) {
        return [...others, intervention]
      }
      return updated
    })

    showToast('Intervention deferred to tomorrow', 'red')
  }

  const pauseIntervention = (id: string) => {
    setInterventions(prevInterventions =>
      prevInterventions.map(intervention =>
        intervention.id === id ? { ...intervention, status: 'paused' as const } : intervention
      )
    )
    showToast('Intervention paused', 'yellow')
  }

  const handleCardDoubleClick = useCallback((intervention: PriorityIntervention) => {
    setSelectedIntervention(intervention)
    setActiveCase(intervention)
    setShowActionsModal(true)
    setIsInterviewMinimized(false)
    setValidationItems([])

    // Analytics: Track insight exploration (depth of engagement)
    trackInsightGenerated({
      insight_type: intervention.patternType,
      risk_probability: intervention.riskProbability,
      confidence: intervention.confidence,
    })

    trackInsightViewed({
      insight_type: intervention.patternType,
      intervention_id: intervention.id,
    })

    if (!hasTrackedTimeToFirstInsight.current) {
      const elapsedSeconds = (Date.now() - startTimeRef.current) / 1000
      trackTimeToFirstInsight({ seconds: elapsedSeconds })
      hasTrackedTimeToFirstInsight.current = true
    }

    // Restore state
    const saved = caseStorage[intervention.id]
    if (saved) {
      setCaseStatus(saved.status)
      setCaseMemory(saved.memory || [])
      // If case was in progress, show intervention panel; otherwise insight
      setModalView(saved.status === 'in_progress' ? 'intervention' : 'insight')
    } else {
      setCaseStatus("idle")
      setCaseMemory([])
      setModalView('insight')
    }
  }, [caseStorage])

  const showToast = useCallback((message: string, color: string) => {
    setToast({ message, color })
    setTimeout(() => setToast(null), 3000)
  }, [])

  const handleFeedback = useCallback((type: string) => {
    console.log(`HR Feedback: ${type}`)
    const score = type === 'helpful' ? 10 : type === 'not-helpful' ? 6 : 0
    trackNpsSubmitted({ score, feedback: type })
    showToast('Feedback recorded.', 'green')
  }, [showToast])

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      showToast('Copied to clipboard - ready to share with manager', 'green')
    }).catch(() => {
      showToast('Unable to copy to clipboard', 'red')
    })
  }

  const getRecommendedActions = (patternType: string) => {
    const actions: Record<string, {
      immediateActions: string[];
      managerActions: string[];
      retentionLevers: string[];
      highRiskBehaviors: string[];
      communicationRisks: string[];
      conversation_starter: string;
    }> = {
      burnout: {
        immediateActions: [
          'I\'d prioritize a focused 1:1 within the next 48 hours — centered on workload sustainability rather than deliverable tracking.',
          'I\'d keep the first conversation deliberately low-pressure. The goal is active listening, not formal metrics.',
        ],
        managerActions: [
          'I\'d recommend the manager audits and redistributes current non-critical sprint assignments immediately.',
          'I\'d suggest increasing recognition frequency during team syncs to acknowledge effort proportionally.',
        ],
        retentionLevers: [
          'I\'d verify PTO usage and proactively suggest a 1–2 day recovery window to offset fatigue signals.',
        ],
        highRiskBehaviors: [
          'Dismissing these indicators as temporary stress will likely accelerate disengagement signals.',
          'Introducing new urgent deliverables right now poses a high risk of triggering active resignation intent.',
        ],
        communicationRisks: [
          'Avoid using structured check-lists; they may feel mechanical or dismissive to the employee.',
        ],
        conversation_starter: '"I\'ve noticed your workload has been intense lately, and I want to make sure we\'re setting you up for sustainable success. Can we talk about what\'s on your plate and where I can help reduce the pressure?"'
      },
      promotion: {
        immediateActions: [
          'I\'d prioritize a 45-minute career trajectory conversation within the next 3 days. The stagnation signal is strengthening.',
          'I\'d prepare and share a written promotion criteria checklist before that meeting — transparency builds trust faster.',
        ],
        managerActions: [
          'I\'d recommend the manager maps recent contributions to the next level\'s expectations today.',
          'I\'d connect them with a cross-functional sponsor to demonstrate long-term organizational investment.',
        ],
        retentionLevers: [
          'I\'d fast-track the formal promotion review cycle and communicate a concrete, transparent timeline.',
        ],
        highRiskBehaviors: [
          'Offering vague timelines or future promises without specific dates will likely erode trust further.',
          'Failing to acknowledge their recent contributions before discussing growth areas will land poorly.',
        ],
        communicationRisks: [
          'Do not frame growth around headcount constraints; keep it entirely focused on their contributions.',
        ],
        conversation_starter: '"I want to understand how you\'re feeling about your growth here. What kind of work would make you feel more challenged or excited right now? Let\'s map out a concrete path forward together."'
      },
      satisfaction: {
        immediateActions: [
          'I\'d schedule a 30-minute informal check-in within 3 days. Keep it conversational — the signal suggests they need to feel heard.',
          'I\'d identify 1–2 specific friction points during that conversation and commit to addressing them within 2 weeks.',
        ],
        managerActions: [
          'I\'d connect them with an internal mentor or sponsor in their area of interest this week.',
          'I\'d suggest a minor adjustment in task selection to realign their daily work to their strengths.',
        ],
        retentionLevers: [
          'I\'d offer development and growth opportunities aligned directly to their stated interests.',
        ],
        highRiskBehaviors: [
          'Treating these concerns as a passing phase would miss a critical retention window.',
          'Attempting to fix engagement shifts with compensation adjustments alone rarely resolves meaning gaps.',
        ],
        communicationRisks: [
          'Avoid using automated feedback formats; keep all outreach human and conversational.',
        ],
        conversation_starter: '"I care about your experience here and want to make sure your role feels meaningful. What parts of your work energize you, and what feels like it\'s draining you right now?"'
      },
      performance: {
        immediateActions: [
          'I\'d schedule a 1:1 support coaching session within 3 days — frame it explicitly as support, not formal metrics.',
          'I\'d co-create 2–3 specific, measurable micro-goals for the next 14 days to rebuild confidence.',
        ],
        managerActions: [
          'I\'d recommend the manager highlights 2 positive contributions from their recent projects.',
          'I\'d suggest setting up a private coaching cycle separate from formal performance reviews.',
        ],
        retentionLevers: [
          'I\'d explore whether a brief skills support or shadowing arrangement with a senior peer would stabilize confidence.',
        ],
        highRiskBehaviors: [
          'Initiating formal performance improvement protocols before establishing support can trigger permanent disengagement.',
          'Failing to separate external stressors or task volume from direct capabilities erodes safety.',
        ],
        communicationRisks: [
          'Avoid reviewing performance metrics in team syncs; keep all alignment strictly private.',
        ],
        conversation_starter: '"I\'ve noticed a shift in your recent work and I want to understand what\'s going on — not to evaluate, but to support you. Is there anything that\'s been challenging or distracting you lately?"'
      },
      commute: {
        immediateActions: [
          'I\'d discuss a trial 2–3 day remote or hybrid arrangement within the next week to stabilize physical presence friction.',
          'I\'d propose shifted core work hours to bypass peak travel congestion starting next week.',
        ],
        managerActions: [
          'I\'d recommend the manager audits which tasks require physical presence versus remote execution.',
          'I\'d suggest researching co-working spaces near their residential area within 5 days.',
        ],
        retentionLevers: [
          'I\'d offer scheduling flexibility as a supportive retention resource rather than a reward.',
        ],
        highRiskBehaviors: [
          'Deprioritizing commute concerns relative to core office hours can lead to silent attrition.',
          'Comparing their travel threshold to colleagues\' commutes will minimize their specific challenge.',
        ],
        communicationRisks: [
          'Avoid tying home office options to performance metrics; it will feel punitive.',
        ],
        conversation_starter: '"I know the commute can be a real factor in how you feel about work day-to-day. Let\'s talk about what flexibility would make the biggest difference for you — I want to find something that works."'
      }
    }
    return actions[patternType] || { immediateActions: [], managerActions: [], retentionLevers: [], highRiskBehaviors: [], communicationRisks: [], conversation_starter: '' }
  }



  // Split interventions into NOW (1), TODAY (2-6), LATER (7+)
  // Case lifecycle segments for Today Page — memoized to avoid re-sorting on unrelated state changes
  const { nowItem, todayItems, laterItems, sortedInterventions } = useMemo(() => {
    const dashboardInterventions = interventions.filter(i => i.status !== 'closed')

    const getCategory = (i: PriorityIntervention) => {
      if (i.status === 'new' && i.baselineDays >= 14) return 0;
      if (i.status === 'active' || i.status === 'validated') return 1;
      return 2;
    };

    const sorted = [...dashboardInterventions].sort((a, b) => {
      const aCategory = getCategory(a);
      const bCategory = getCategory(b);

      if (aCategory !== bCategory) {
        return aCategory - bCategory;
      }

      const aDateStr = a.status === 'active' && a.startedAt ? a.startedAt : a.generatedAt;
      const bDateStr = b.status === 'active' && b.startedAt ? b.startedAt : b.generatedAt;

      const aTime = new Date(aDateStr).getTime();
      const bTime = new Date(bDateStr).getTime();

      if (!isNaN(aTime) && !isNaN(bTime)) {
        if (aTime !== bTime) return aTime - bTime;
      }

      return b.riskProbability - a.riskProbability;
    })

    return {
      sortedInterventions: sorted,
      nowItem: sorted.length > 0 ? sorted[0] : null,
      todayItems: sorted.filter((i, index) => {
        if (index === 0) return false; 
        if (index < 6) return true;
        if (i.status === 'active' || i.status === 'validated') return true;
        return false;
      }),
      laterItems: sorted.filter((i, index) => {
        if (index === 0) return false;
        if (index < 6) return false;
        if (i.status === 'active' || i.status === 'validated') return false;
        return true;
      })
    }
  }, [interventions])



  // Memoize recommended actions — only recompute when the selected intervention changes
  const actionsData = useMemo(() => {
    if (!selectedIntervention) return null
    return getRecommendedActions(selectedIntervention.patternType)
  }, [selectedIntervention])

  // Stable DayPicker style objects — prevent recreation per render
  const dayPickerStyles = useMemo(() => ({
    caption: { color: '#fff', fontSize: '12px', fontWeight: 'bold' as const },
    head_cell: { color: '#666', fontSize: '9px', textTransform: 'uppercase' as const },
    day: { color: '#ccc', borderRadius: '8px' },
  }), [])

  if (loading) {
    return (
      <div className="flex-1 p-6 space-y-6 bg-background min-h-screen">
        <div className="text-white">Loading...</div>
      </div>
    )
  }



  return (
    <div className="flex-1 px-4 sm:px-6 pt-6 pb-12 space-y-6 bg-background min-h-screen">
      {/* Toast */}
      {toast && (
        <div className="fixed top-6 right-6 z-50 animate-in slide-in-from-top-5 duration-300">
          <div className={`px-6 py-4 rounded-lg shadow-2xl border backdrop-blur-xl ${toast.color === 'blue' ? 'bg-blue-500/20 border-blue-400/50 text-blue-200' :
            toast.color === 'green' ? 'bg-green-500/20 border-green-400/50 text-green-200' :
              toast.color === 'yellow' ? 'bg-yellow-500/20 border-yellow-400/50 text-yellow-200' :
                toast.color === 'red' ? 'bg-red-500/20 border-red-400/50 text-red-200' :
                  'bg-green-500/20 border-green-400/50 text-green-200'
            }`}>
            <p className="font-semibold text-sm">{toast.message}</p>
          </div>
        </div>
      )}

      {/* Header with Support Link */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Priority Briefing</h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">Cohort-level patterns requiring action</p>
        </div>
        <button
          onClick={() => { setIsSupportDrawerOpen(true); trackSupportOpened({ page: 'today' }); }}
          className="flex items-center gap-2 px-3 py-2 bg-white/5 border border-slate-600/30 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 hover:border-slate-500 transition-all text-xs"
        >
          <Headphones className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Need help?</span>
        </button>
      </div>

      {/* Actionable Case Launcher */}
      {(() => {
        const searchResults = searchQuery.trim()
          ? interventions.filter(i =>
              getEmployeeName(parseInt(i.id)).toLowerCase().includes(searchQuery.toLowerCase()) ||
              i.employeeId.toLowerCase().includes(searchQuery.toLowerCase()) ||
              i.role.toLowerCase().includes(searchQuery.toLowerCase())
            )
          : [];

        const getCaseState = (emp: PriorityIntervention) => {
          const saved = caseStorage[emp.id];
          if (saved?.status === 'completed') return 'completed' as const;
          if (saved?.status === 'in_progress') return 'in_progress' as const;
          if (emp.status === 'active' || emp.status === 'validated') return 'in_progress' as const;
          return 'idle' as const;
        };

        const getStateConfig = (state: 'idle' | 'in_progress' | 'completed', isAI: boolean) => {
          if (state === 'in_progress') return {
            tag: 'In Progress', tagClass: 'bg-amber-400/15 text-amber-400 border-amber-400/25',
            action: 'Resume Case', actionClass: 'text-amber-400',
            subtitle: isAI ? 'AI Case · Active intervention' : 'Manual · Active intervention',
          };
          if (state === 'completed') return {
            tag: 'Closed', tagClass: 'bg-white/5 text-white/40 border-white/10',
            action: 'View History', actionClass: 'text-white/40',
            subtitle: isAI ? 'AI Case · Completed' : 'Manual · Completed',
          };
          return {
            tag: isAI ? 'AI Case' : 'Manual', tagClass: isAI ? 'bg-blue-500/15 text-blue-400 border-blue-500/25' : 'bg-purple-500/15 text-purple-400 border-purple-500/25',
            action: 'Start Intervention', actionClass: 'text-[#B58342]',
            subtitle: isAI ? 'AI-detected pattern · No active case' : 'Manual Intervention · No active case',
          };
        };

        const handleSearchKeyDown = (e: React.KeyboardEvent) => {
          if (!searchResults.length) return;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSearchHighlightIndex(prev => (prev < searchResults.length - 1 ? prev + 1 : 0));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSearchHighlightIndex(prev => (prev > 0 ? prev - 1 : searchResults.length - 1));
          } else if (e.key === 'Enter' && searchHighlightIndex >= 0) {
            e.preventDefault();
            handleCardDoubleClick(searchResults[searchHighlightIndex]);
            setSearchQuery('');
            setSearchHighlightIndex(-1);
            searchInputRef.current?.blur();
          } else if (e.key === 'Escape') {
            setSearchQuery('');
            setSearchHighlightIndex(-1);
            searchInputRef.current?.blur();
          }
        };

        const showDropdown = searchFocused && searchQuery.trim().length > 0;

        return (
          <div className="relative z-50 w-1/2">
            {/* Command Palette Input */}
            <div className={`relative group transition-all duration-300 rounded-lg ${showDropdown ? 'shadow-[0_0_15px_rgba(181,131,66,0.06)]' : ''}`}>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/20 group-focus-within:text-[#B58342]/60 transition-colors pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search employee..."
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setSearchHighlightIndex(e.target.value.trim() ? 0 : -1); }}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 200)}
                onKeyDown={handleSearchKeyDown}
                className="w-full bg-transparent border border-white/[0.06] rounded-lg pl-9 pr-16 py-2 text-xs text-white placeholder:text-white/25 outline-none ring-0 shadow-none focus:outline-none focus:ring-0 focus:shadow-none focus:border-[#B58342]/30 focus-visible:outline-none focus-visible:ring-0 active:outline-none active:ring-0 transition-all"
                style={{ WebkitAppearance: 'none', boxShadow: 'none' }}
              />
              <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.08] text-[9px] text-white/25 font-mono pointer-events-none select-none">⌘K</kbd>
            </div>

            {/* Results Dropdown */}
            {showDropdown && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-[#1c1c1e]/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.5)] max-h-[340px] overflow-y-auto custom-scrollbar animate-in fade-in slide-in-from-top-2 duration-200">
                {searchResults.length === 0 ? (
                  <div className="p-6 text-center">
                    <p className="text-white/40 text-xs">No employees match &quot;{searchQuery}&quot;</p>
                  </div>
                ) : (
                  <div className="p-1.5">
                    {searchResults.map((emp, idx) => {
                      const empName = getEmployeeName(parseInt(emp.id));
                      const state = getCaseState(emp);
                      const isAI = emp.status !== 'new' || emp.baselineDays >= 14;
                      const config = getStateConfig(state, isAI);
                      const isHighlighted = idx === searchHighlightIndex;

                      return (
                        <div
                          key={emp.id}
                          className={`group relative flex items-center justify-between gap-3 p-3 rounded-xl cursor-pointer transition-all duration-200 ${
                            isHighlighted
                              ? 'bg-white/10 shadow-[0_0_20px_rgba(181,131,66,0.08)]'
                              : 'hover:bg-white/[0.07]'
                          }`}
                          onClick={() => {
                            handleCardDoubleClick(emp);
                            setSearchQuery('');
                            setSearchHighlightIndex(-1);
                          }}
                          onMouseEnter={() => setSearchHighlightIndex(idx)}
                        >
                          {/* Left: Employee info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-0.5">
                              <span className="text-sm font-semibold text-white truncate">{empName}</span>
                              <span className={`px-1.5 py-px rounded-full text-[9px] font-bold border uppercase tracking-wider flex-shrink-0 ${config.tagClass}`}>
                                {config.tag}
                              </span>
                            </div>
                            <p className="text-[11px] text-white/40 truncate">{config.subtitle}</p>
                            <p className="text-[10px] text-white/25 mt-0.5">{emp.employeeId} · {emp.role}</p>
                          </div>

                          {/* Right: Action hint */}
                          <div className={`flex items-center gap-1.5 flex-shrink-0 transition-all duration-200 ${
                            isHighlighted ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-2 group-hover:opacity-100 group-hover:translate-x-0'
                          }`}>
                            <span className={`text-[11px] font-semibold ${config.actionClass}`}>{config.action}</span>
                            <ArrowRight className={`w-3.5 h-3.5 ${config.actionClass}`} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Keyboard hint footer */}
                <div className="border-t border-white/5 px-4 py-2 flex items-center gap-4">
                  <div className="flex items-center gap-1"><kbd className="px-1 py-0.5 rounded bg-white/10 text-[9px] text-white/40 font-mono">↑↓</kbd><span className="text-[9px] text-white/25">navigate</span></div>
                  <div className="flex items-center gap-1"><kbd className="px-1 py-0.5 rounded bg-white/10 text-[9px] text-white/40 font-mono">↵</kbd><span className="text-[9px] text-white/25">select</span></div>
                  <div className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] text-white/40 font-mono">esc</kbd><span className="text-[9px] text-white/25">close</span></div>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {interventions.length === 0 ? (
        <div className="text-center py-16 text-slate-400 text-sm sm:text-base">
          {(() => { trackEmptyStateSeen({ page: 'today', empty_type: 'no_interventions' }); return null; })()}
          No priority interventions at this time. All cohorts showing healthy patterns.
        </div>
      ) : (
        <div className="space-y-6">
          {/* NOW - Primary Glass Focus Panel */}
          {nowItem && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="h-1 w-1 rounded-full bg-amber-400"></div>
                <p className="text-amber-400 text-xs font-semibold uppercase tracking-wide">Now</p>
              </div>

              <div
                className={`relative glass-card transition-all duration-500 ${getStatusBorderColor(nowItem)} p-6 sm:p-8 premium-shadow ${nowItem.status === 'active' ? 'shadow-blue-500/10' : nowItem.status === 'validated' ? 'shadow-[0_0_30px_rgba(181,131,66,0.15)]' : ''} ${nowItem.baselineDays < 14 ? 'opacity-60 grayscale cursor-not-allowed group' : 'cursor-pointer hover:border-opacity-80'}`}
                onDoubleClick={() => nowItem.baselineDays >= 14 && handleCardDoubleClick(nowItem)}
                title={nowItem.baselineDays < 14 ? "Minimum 14 days of activity required to establish a behavioral baseline for reliable insights." : ""}
              >
                {nowItem.status !== 'active' && nowItem.baselineDays < 14 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <Shield className="h-12 w-12 text-slate-500 mb-4 opacity-50" />
                    <p className="text-slate-300 text-lg font-medium max-w-xs mx-auto">
                      Insufficient behavioral baseline. Minimum 14 days of activity required.
                    </p>
                    <div className="mt-8 w-full h-12 bg-slate-800/50 rounded-lg flex items-center justify-center text-slate-500 font-semibold border border-slate-700">
                      Locked
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Status Badge & Actions */}
                    <div className="flex items-center gap-2 mb-4">
                      <div className="flex flex-col">
                        <span className="text-slate-400 text-xs sm:text-sm">{nowItem.employeeId} · {nowItem.role}</span>
                        {nowItem.status === 'active' && nowItem.startedAt && (
                          <span className="text-[10px] text-blue-400/80 font-medium">Intervention started {Math.max(1, Math.floor((new Date().getTime() - new Date(nowItem.startedAt).getTime()) / (1000 * 60 * 60 * 24)))} days ago</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 ml-auto">
                        <StatusBadge status={nowItem.status} />
                        <button
                          onClick={() => viewEmployeeDetails(nowItem.id)}
                          className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                          title="View employee directory"
                        >
                          <Eye className="h-4 w-4 text-slate-400 hover:text-[#B58342]" />
                        </button>
                      </div>
                    </div>

                    {/* Pattern Detected */}
                    <div className="mb-4">
                      <p className="text-white/90 text-[15px] font-medium leading-[1.6]">
                        {nowItem.detectedPattern}
                      </p>
                    </div>

                    {/* Why It Matters */}
                    <div className="mb-6">
                      <p className="text-white/60 text-[13px] font-normal leading-[1.65]">
                        {nowItem.whyItMatters}
                      </p>
                    </div>

                    {/* Recommended Action */}
                    <div className="bg-[#B58342]/10 border border-[#B58342]/30 rounded-lg p-4 mb-6">
                      <p className="text-white/70 text-[13px] font-normal leading-[1.65]">
                        {nowItem.recommendedAction}
                      </p>
                    </div>

                    {/* Risk Meta Data */}
                    <RiskMetaCollapsed intervention={nowItem} />

                    {/* Time Cue */}
                    <div className="flex items-center gap-2 text-slate-400 text-xs mb-6">
                      <Clock className="h-3 w-3" />
                      <span>Recommended within 7 days · Pending {nowItem.daysActive} {nowItem.daysActive === 1 ? 'day' : 'days'}</span>
                    </div>

                    {/* Action Buttons - Hierarchical Layout */}
                    <div className="space-y-3">
                      {(nowItem.status === 'active' || nowItem.status === 'validated') ? (
                        <Button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleCardDoubleClick(nowItem)
                          }}
                          className="w-full h-12 bg-primary hover:bg-primary/90 transition-colors duration-200 text-white font-semibold text-base shadow-lg"
                        >
                          View case
                        </Button>
                      ) : (
                        <Button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleCardDoubleClick(nowItem)
                          }}
                          className="w-full h-12 bg-primary hover:bg-primary/90 transition-colors duration-200 text-white font-semibold text-base shadow-lg"
                        >
                          Review Trend
                        </Button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          )
          }

          {/* TODAY - Flat, De-emphasized */}
          {
            todayItems.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="h-1 w-1 rounded-full bg-blue-400"></div>
                  <p className="text-blue-400 text-xs font-semibold uppercase tracking-wide">Today</p>
                </div>

                <div className="space-y-2">
                  {todayItems.map((item) => (
                    <div
                      key={item.id}
                      className={`bg-white/5 border-2 transition-all duration-500 ${getStatusBorderColor(item)} rounded-lg p-4 ${item.status === 'active' ? 'shadow-[0_0_15px_rgba(59,130,246,0.05)]' : item.status === 'validated' ? 'shadow-[0_0_20px_rgba(181,131,66,0.15)]' : ''} ${item.baselineDays < 14 ? 'opacity-60 grayscale cursor-not-allowed group' : 'hover:bg-white/10 cursor-pointer'}`}
                      onDoubleClick={() => item.baselineDays >= 14 && handleCardDoubleClick(item)}
                      title={item.baselineDays < 14 ? "Minimum 14 days of activity required to establish a behavioral baseline for reliable insights." : ""}
                    >
                      {item.status !== 'active' && item.baselineDays < 14 ? (
                        <div className="flex flex-col items-center justify-center py-6 text-center">
                          <Shield className="h-8 w-8 text-slate-500 mb-2 opacity-50" />
                          <p className="text-slate-400 text-xs font-medium max-w-[180px] mx-auto">
                            Insufficient behavioral baseline. Minimum 14 days of activity required.
                          </p>
                          <div className="mt-4 w-full h-10 bg-slate-800/50 rounded-lg flex items-center justify-center text-slate-600 text-xs font-semibold border border-slate-700/50">
                            Locked
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-start justify-between gap-4 mb-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-2">
                                <div className="flex flex-col">
                                  <span className="text-slate-400 text-xs">{item.employeeId} · {item.role}</span>
                                  {item.status === 'active' && item.startedAt && (
                                    <span className="text-[9px] text-blue-400/70 font-medium">Started {Math.max(1, Math.floor((new Date().getTime() - new Date(item.startedAt).getTime()) / (1000 * 60 * 60 * 24)))} days ago</span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 ml-auto">
                                  <StatusBadge status={item.status} />
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      viewEmployeeDetails(item.id)
                                    }}
                                    className="p-1 rounded hover:bg-white/10 transition-colors"
                                    title="View employee directory"
                                  >
                                    <Eye className="h-3.5 w-3.5 text-slate-500 hover:text-[#B58342]" />
                                  </button>
                                </div>
                              </div>
                              <p className="text-white/85 text-[13px] font-normal leading-[1.55] mb-1">
                                {item.detectedPattern}
                              </p>
                              <p className="text-white/50 text-[12px] font-normal leading-[1.55]">
                                {item.recommendedAction}
                              </p>
                            </div>
                          </div>

                          <div className="space-y-2 mt-4">
                            {(item.status === 'active' || item.status === 'validated') ? (
                              <Button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleCardDoubleClick(item)
                                }}
                                className="w-full h-10 bg-primary hover:bg-primary/90 transition-colors duration-200 text-white font-medium shadow-sm transition-all text-xs"
                              >
                                View case
                              </Button>
                            ) : (
                              <Button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleCardDoubleClick(item)
                                }}
                                className="w-full h-10 bg-primary hover:bg-primary/90 transition-colors duration-200 text-white font-medium text-xs shadow-sm transition-all"
                              >
                                Review Trend
                              </Button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )
          }

          {/* LATER - Collapsed */}
          {
            laterItems.length > 0 && (
              <div>
                <button
                  onClick={() => setLaterCollapsed(!laterCollapsed)}
                  className="flex items-center gap-2 mb-3 hover:opacity-80 transition-opacity"
                >
                  {laterCollapsed ? <ChevronDown className="h-4 w-4 text-slate-500" /> : <ChevronUp className="h-4 w-4 text-slate-500" />}
                  <p className="text-slate-500 text-xs font-semibold uppercase tracking-wide">
                    Later ({laterItems.length})
                  </p>
                </button>

                {!laterCollapsed && (
                  <div className="space-y-1">
                    {laterItems.map((item) => (
                      <div
                        key={item.id}
                        className={`bg-transparent border-2 ${getStatusBorderColor(item)} rounded-lg p-3 transition-all ${item.status === 'closed' ? 'opacity-40' : ''
                          }`}
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <span className="text-slate-500 text-xs truncate">
                              {item.employeeId} · {item.detectedPattern}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <button
                              onClick={() => viewEmployeeDetails(item.id)}
                              className="p-1.5 rounded hover:bg-white/10 transition-colors"
                              title="View employee directory"
                            >
                              <Eye className="h-3.5 w-3.5 text-slate-500 hover:text-[#B58342]" />
                            </button>
                            {item.status === 'closed' && (
                              <span className="text-green-500 text-xs flex items-center gap-1">
                                <CheckCircle2 className="h-3 w-3" />
                                Done
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          }
        </div >
      )}

      {/* Privacy Footer */}
      <div className="bg-slate-900/30 border border-slate-800/50 rounded-lg p-3">
        <div className="flex items-start gap-2">
          <Shield className="h-3 w-3 text-slate-500 flex-shrink-0 mt-0.5" />
          <p className="text-slate-500 text-xs leading-relaxed">
            Pattern-level interventions only. Employee identifiers are de-identified. No raw signals or sentiment data displayed.
          </p>
        </div>
      </div>

      {/* Support Drawer */}
      <Suspense fallback={null}>
        <SupportDrawer
          isOpen={isSupportDrawerOpen}
          onClose={() => setIsSupportDrawerOpen(false)}
          context={{
            page: 'Today - Priority Briefing',
            orgId: 'demo-org-001',
            userId: 'demo-user-001'
          }}
        />
      </Suspense>

      {/* Confirm Closure Modal */}
      {
        showConfirmClose && interventionToClose && typeof document !== 'undefined' && createPortal(
          <>
            <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[110] animate-in fade-in duration-200" onClick={() => setShowConfirmClose(false)} />
            <div className="fixed inset-0 z-[111] flex items-center justify-center p-4">
              <div className="bg-[#1c1c1e] border border-white/10 rounded-2xl p-6 max-w-sm w-full shadow-2xl animate-in zoom-in-95 duration-200">
                <h3 className="text-white font-semibold text-lg mb-2">Mark Case as Done?</h3>
                <p className="text-slate-400 text-sm mb-6">
                  This will close the case for <span className="text-white">{interventionToClose!.employeeId.split('-')[1]}</span> and move it to Case History. This action cannot be undone.
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => setShowConfirmClose(false)}
                    className="flex-1 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white font-medium transition-all text-sm border border-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      updateInterventionStatus(interventionToClose!.id, 'closed')
                      setShowConfirmClose(false)
                      setInterventionToClose(null)
                    }}
                    className="flex-1 py-2 rounded-xl bg-green-500/20 hover:bg-green-500/30 text-green-400 font-semibold transition-all text-sm border border-green-500/20"
                  >
                    Confirm
                  </button>
                </div>
              </div>
            </div>
          </>,
          document.body
        )
      }

      {/* Recommended Actions Modal - Apple Liquid Glass Style */}
      {
        showActionsModal && selectedIntervention && typeof document !== 'undefined' && (() => { const si = selectedIntervention!; return createPortal(
          <>
            {/* Overlay - Darker blur like iOS */}
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-xl z-[100] animate-in fade-in duration-200"
              onClick={() => setShowActionsModal(false)}
            />

            {/* Modal - iOS Style Frosted Glass */}
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
              <div
                className={`relative bg-[#1c1c1e]/80 backdrop-blur-3xl border border-white/10 rounded-[28px] shadow-[0_8px_32px_rgba(0,0,0,0.4)] w-full flex flex-col overflow-hidden transition-all duration-300 ${modalView === 'scheduling' ? 'max-w-4xl max-h-[85vh] min-h-[70vh]' : 'max-w-3xl max-h-[90vh]'}`}
                onClick={(e) => e.stopPropagation()}
                style={{
                  backdropFilter: 'blur(40px) saturate(180%)',
                  WebkitBackdropFilter: 'blur(40px) saturate(180%)',
                  willChange: 'transform',
                  backfaceVisibility: 'hidden',
                }}
              >
                {/* Header - Dark frosted glass (hidden in scheduling view which has its own header) */}
                <div className="border-b border-white/5 p-5" style={{ display: modalView === 'scheduling' ? 'none' : undefined }}>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div>
                        <h2 className="text-base font-semibold text-white/95">
                          {getEmployeeName(parseInt(si.id))}
                        </h2>
                        <p className="text-white/50 text-xs mt-0.5">
                          {si.employeeId} · {si.role}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <InsightTimestamp timestamp={si.generatedAt} />
                      <button
                        onClick={() => setShowActionsModal(false)}
                        className="p-1 rounded-full hover:bg-white/10 transition-all text-white/60 hover:text-white/90"
                      >
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>

                {/* PANEL: Insight View — always mounted, hidden via CSS to preserve scroll/accordion state */}
                <div 
                  className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-5 space-y-3"
                  style={{ 
                    display: modalView === 'insight' ? undefined : 'none'
                  }}
                >
                  {/* 1. Risk Overview Panel */}
                  <RiskOverviewPanel intervention={si} />

                  {/* Supplemental: Retention Value at Risk (Dynamic) */}
                  <RetentionValueAtRisk
                    totalValueAtRisk={480000}
                    replacementCost={250000}
                    productivityLoss={160000}
                    rampUpCost={70000}
                    riskProbability={si.riskProbability}
                    isLoading={false}
                  />

                  {/* 2. Multi-Signal Disclosure Accordion */}
                  <SignalBreakdownAccordion signals={si.signals} />

                  {/* 3. Trend Explanation Section */}
                  <div className="space-y-3">
                    {/* Pattern Badge */}
                    <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-3">
                      <p className="text-white/80 text-xs font-medium leading-relaxed">
                        {si.detectedPattern}
                      </p>
                    </div>

                    {/* Why It Matters */}
                    <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4">
                      <h3 className="text-white/50 font-medium text-[10px] uppercase tracking-wider mb-2">
                        Why This Matters
                      </h3>
                      <p className="text-white/70 text-[13px] font-normal leading-[1.65]">
                        {si.whyItMatters}
                      </p>
                    </div>
                  </div>

                  {/* 4. Stay Interview Prompt */}
                  {caseStatus === 'idle' && (
                    <div className="bg-white/[0.03] border border-amber-400/15 rounded-2xl p-5 mt-3">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                          <h3 className="text-amber-300 font-semibold text-[13px]">Stay Interview Required</h3>
                        </div>
                        <span className="text-[10px] text-white/40 uppercase tracking-wider font-medium">Within 7 days</span>
                      </div>
                      <p className="text-white/60 text-xs leading-relaxed mb-4">
                        Risk signal detected. Start with a stay interview to validate and enrich the case before action.
                      </p>
                      <div className="flex gap-2.5">
                        <button 
                          onClick={() => {
                            trackReportDownloaded({ report_type: 'interview_guide', intervention_id: si.id })
                            showToast('Stay Interview Guide downloaded', 'green')
                          }}
                          className="flex-1 bg-[#B58342] hover:bg-[#d4a05a] text-white text-xs font-medium py-2.5 rounded-xl transition-all"
                        >
                          Download Guide
                        </button>
                        {scheduledInfo[si.id] ? (
                          <div className="flex-1 bg-green-500/10 border border-green-500/20 text-green-400 text-xs font-medium py-2.5 rounded-xl text-center flex items-center justify-center gap-1.5">
                            <CheckCircle2 className="w-3 h-3" />
                            Scheduled · {scheduledInfo[si.id].date}
                          </div>
                        ) : (
                          <button 
                            onClick={() => setModalView('scheduling')}
                            className="flex-1 bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-white/15 text-white/70 hover:text-white/90 text-xs font-medium py-2.5 rounded-xl transition-all"
                          >
                            Mark as Scheduled
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Stay interview completed badge */}
                  {caseStatus === 'completed' && (
                    <div className="bg-amber-400/5 backdrop-blur-xl border border-amber-400/20 rounded-2xl p-4 mt-3">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-amber-400 flex-shrink-0" />
                        <div>
                          <h3 className="text-amber-400 font-semibold text-sm">Stay Interview Completed</h3>
                          <p className="text-white/50 text-[10px] mt-0.5">Interview analyzed. Actions updated. Pending HR close-out.</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 5. Blue Card → Intervention Guidance + Red Card → Escalation Risks */}
                  <div className="space-y-3 relative group/actions">
                    <div className="space-y-3 transition-all duration-500">
                      
                      {/* BLUE CARD — RECOMMENDED INTERVENTION PLAN */}
                      <div className="bg-[#1a2e4a]/20 border border-blue-500/10 rounded-2xl p-4 sm:p-5">
                        <div className="flex items-center gap-2 mb-1">
                          <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                          <h3 className="text-blue-400 font-semibold text-[11px] uppercase tracking-wider">
                            Recommended Intervention Plan
                          </h3>
                        </div>
                        <p className="text-white/40 text-[10px] mb-4">
                          Actionable retention execution
                        </p>

                        {actionsData && (
                          <div className="space-y-4">
                            {/* Immediate Actions */}
                            <div className="border-b border-white/5 pb-3">
                              {isMobile ? (
                                <button 
                                  onClick={() => setOpenSections(prev => ({ ...prev, immediate: !prev.immediate }))}
                                  className="w-full flex items-center justify-between cursor-pointer select-none text-left focus:outline-none py-1"
                                >
                                  <span className="text-blue-300/80 font-semibold text-[10px] uppercase tracking-widest">
                                    Immediate Actions
                                  </span>
                                  <svg className={`w-3.5 h-3.5 text-blue-400/50 transition-transform duration-200 ${openSections.immediate ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                                  </svg>
                                </button>
                              ) : (
                                <h4 className="text-blue-300/80 font-semibold text-[10px] uppercase tracking-widest mb-3">
                                  Immediate Actions
                                </h4>
                              )}
                              {(!isMobile || openSections.immediate) && (
                                <ul className="space-y-2.5 mt-2">
                                  {actionsData.immediateActions?.map((action, index) => (
                                    <li key={index} className="flex items-start gap-2.5">
                                      <span className="flex-shrink-0 text-blue-400/60 text-xs mt-0.5">—</span>
                                      <p className="text-white/75 text-xs leading-relaxed">{action}</p>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>

                            {/* Manager Actions */}
                            <div className="border-b border-white/5 pb-3">
                              {isMobile ? (
                                <button 
                                  onClick={() => setOpenSections(prev => ({ ...prev, manager: !prev.manager }))}
                                  className="w-full flex items-center justify-between cursor-pointer select-none text-left focus:outline-none py-1"
                                >
                                  <span className="text-blue-300/80 font-semibold text-[10px] uppercase tracking-widest">
                                    Manager Actions
                                  </span>
                                  <svg className={`w-3.5 h-3.5 text-blue-400/50 transition-transform duration-200 ${openSections.manager ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                                  </svg>
                                </button>
                              ) : (
                                <h4 className="text-blue-300/80 font-semibold text-[10px] uppercase tracking-widest mb-3">
                                  Manager Actions
                                </h4>
                              )}
                              {(!isMobile || openSections.manager) && (
                                <ul className="space-y-2.5 mt-2">
                                  {actionsData.managerActions?.map((action, index) => (
                                    <li key={index} className="flex items-start gap-2.5">
                                      <span className="flex-shrink-0 text-blue-400/60 text-xs mt-0.5">—</span>
                                      <p className="text-white/75 text-xs leading-relaxed">{action}</p>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>

                            {/* Retention Levers */}
                            <div className="pb-1">
                              {isMobile ? (
                                <button 
                                  onClick={() => setOpenSections(prev => ({ ...prev, levers: !prev.levers }))}
                                  className="w-full flex items-center justify-between cursor-pointer select-none text-left focus:outline-none py-1"
                                >
                                  <span className="text-blue-300/80 font-semibold text-[10px] uppercase tracking-widest">
                                    Retention Levers
                                  </span>
                                  <svg className={`w-3.5 h-3.5 text-blue-400/50 transition-transform duration-200 ${openSections.levers ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                                  </svg>
                                </button>
                              ) : (
                                <h4 className="text-blue-300/80 font-semibold text-[10px] uppercase tracking-widest mb-3">
                                  Retention Levers
                                </h4>
                              )}
                              {(!isMobile || openSections.levers) && (
                                <ul className="space-y-2.5 mt-2">
                                  {actionsData.retentionLevers?.map((action, index) => (
                                    <li key={index} className="flex items-start gap-2.5">
                                      <span className="flex-shrink-0 text-blue-400/60 text-xs mt-0.5">—</span>
                                      <p className="text-white/75 text-xs leading-relaxed">{action}</p>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Conversation Starter */}
                        {actionsData?.conversation_starter && (
                          <div className="mt-4 pt-3 border-t border-white/5">
                            <div className="flex items-center gap-2 mb-2">
                              <svg className="w-3.5 h-3.5 text-blue-400/60" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                              </svg>
                              <span className="text-blue-400/60 font-medium text-[10px] uppercase tracking-wider">
                                Suggested Conversation Starter
                              </span>
                            </div>
                            <div className="bg-blue-500/5 border border-blue-500/10 rounded-xl px-4 py-3">
                              <p className="text-white/80 text-xs leading-relaxed italic">
                                {actionsData.conversation_starter}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* RED CARD — RISK ESCALATORS */}
                      <div className="bg-[#3a1a1a]/15 border border-red-500/10 rounded-2xl p-4 sm:p-5">
                        <div className="flex items-center gap-2 mb-1">
                          <div className="w-1.5 h-1.5 rounded-full bg-red-400/80" />
                          <h3 className="text-red-400/80 font-semibold text-[11px] uppercase tracking-wider">
                            Risk Escalators
                          </h3>
                        </div>
                        <p className="text-white/40 text-[10px] mb-4">
                          Prevent worsening disengagement
                        </p>

                        {actionsData && (
                          <div className="space-y-4">
                            {/* High-Risk Behaviors */}
                            <div className="border-b border-white/5 pb-3">
                              {isMobile ? (
                                <button 
                                  onClick={() => setOpenSections(prev => ({ ...prev, highrisk: !prev.highrisk }))}
                                  className="w-full flex items-center justify-between cursor-pointer select-none text-left focus:outline-none py-1"
                                >
                                  <span className="text-red-300/70 font-semibold text-[10px] uppercase tracking-widest">
                                    High-Risk Behaviors
                                  </span>
                                  <svg className={`w-3.5 h-3.5 text-red-400/40 transition-transform duration-200 ${openSections.highrisk ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                                  </svg>
                                </button>
                              ) : (
                                <h4 className="text-red-300/70 font-semibold text-[10px] uppercase tracking-widest mb-3">
                                  High-Risk Behaviors
                                </h4>
                              )}
                              {(!isMobile || openSections.highrisk) && (
                                <ul className="space-y-2.5 mt-2">
                                  {actionsData.highRiskBehaviors?.map((action, index) => (
                                    <li key={index} className="flex items-start gap-2.5">
                                      <span className="flex-shrink-0 text-red-400/50 text-xs mt-0.5">—</span>
                                      <p className="text-white/70 text-xs leading-relaxed">{action}</p>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>

                            {/* Communication Risks */}
                            <div className="pb-1">
                              {isMobile ? (
                                <button 
                                  onClick={() => setOpenSections(prev => ({ ...prev, comm: !prev.comm }))}
                                  className="w-full flex items-center justify-between cursor-pointer select-none text-left focus:outline-none py-1"
                                >
                                  <span className="text-red-300/70 font-semibold text-[10px] uppercase tracking-widest">
                                    Communication Risks
                                  </span>
                                  <svg className={`w-3.5 h-3.5 text-red-400/40 transition-transform duration-200 ${openSections.comm ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                                  </svg>
                                </button>
                              ) : (
                                <h4 className="text-red-300/70 font-semibold text-[10px] uppercase tracking-widest mb-3">
                                  Communication Risks
                                </h4>
                              )}
                              {(!isMobile || openSections.comm) && (
                                <ul className="space-y-2.5 mt-2">
                                  {actionsData.communicationRisks?.map((action, index) => (
                                    <li key={index} className="flex items-start gap-2.5">
                                      <span className="flex-shrink-0 text-red-400/50 text-xs mt-0.5">—</span>
                                      <p className="text-white/70 text-xs leading-relaxed">{action}</p>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Immediate Next Step */}
                      <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                        <h3 className="text-white/50 font-medium text-[10px] uppercase tracking-wider mb-2">
                          Immediate Next Step
                        </h3>
                        <p className="text-white/70 text-[13px] font-normal leading-[1.65]">
                          {si.recommendedAction}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 6. Insight Feedback Loop */}
                  <div style={{ display: modalView === 'intervention' ? 'none' : undefined }}>
                    <InsightFeedback onFeedback={handleFeedback} />
                  </div>
                </div>

                {/* PANEL: Intervention View — sibling to insight panel, toggled by modalView */}
                <div 
                  className="flex-1 min-h-0 overflow-y-auto custom-scrollbar"
                  style={{ 
                    display: modalView === 'intervention' ? undefined : 'none'
                  }}
                >
                  {/* StayInterviewCard — uses its own ← Back button to return to insight view */}
                  {caseStatus === 'in_progress' && (
                    <Suspense fallback={<div className="p-8 text-center text-white/40 text-sm">Loading interview...</div>}>
                      <StayInterviewCard 
                        employeeName={selectedIntervention ? getEmployeeName(parseInt(selectedIntervention.id)) : 'Employee'}
                        onMinimizeChange={(minimized) => {
                          setIsInterviewMinimized(minimized)
                          if (minimized) setModalView('insight')
                        }}
                        onInterviewCompleted={() => {
                          setCaseStatus('completed')
                          setModalView('insight')
                        }}
                        onBackToReview={() => setModalView('insight')}
                        totalValueAtRisk={480000}
                        status={caseStatus}
                        onAddMemory={(note) => {
                          setCaseMemory(prev => [...prev, note])
                        }}
                        isAiTriggered={
                          si.confidence === 'Low' || 
                          si.confidence === 'Medium' || 
                          (si.confidence === 'High' && si.baselineDays < 21)
                        }
                        riskLevel={
                          si.riskProbability > 0.85 ? 'critical' : 
                          si.riskProbability > 0.7 ? 'high' : 
                          si.riskProbability > 0.5 ? 'moderate' : 'low'
                        }
                      />
                    </Suspense>
                  )}
                </div>

                {/* PANEL: Scheduling View — absolute overlay within modal */}
                <AnimatePresence>
                  {modalView === 'scheduling' && (
                    <motion.div
                      initial={{ opacity: 0, x: 40 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 40 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                      className="absolute inset-0 z-20 flex flex-col bg-[#1c1c1e] rounded-[28px]"
                    >
                      {/* Header — Back / Title / Close */}
                      <div className="flex items-center justify-between px-6 py-4 border-b border-white/8 flex-shrink-0">
                        <button
                          onClick={() => setModalView('insight')}
                          className="flex items-center gap-1.5 text-xs font-medium text-white/50 hover:text-white/80 transition-colors min-w-[60px]"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                          </svg>
                          Back
                        </button>
                        <div className="text-center flex-1">
                          <h3 className="text-white/90 font-semibold text-[14px]">Schedule Interview</h3>
                          <p className="text-white/35 text-[11px] mt-0.5">
                            {selectedIntervention ? getEmployeeName(parseInt(selectedIntervention.id)) : ''}
                          </p>
                        </div>
                        <button
                          onClick={() => setShowActionsModal(false)}
                          className="p-1.5 rounded-lg hover:bg-white/5 text-white/30 hover:text-white/70 transition-colors min-w-[60px] flex justify-end"
                        >
                          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                          </svg>
                        </button>
                      </div>

                      {/* Body — scrollable */}
                      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6">
                        <div className="flex flex-col md:flex-row gap-8">
                          {/* LEFT: Calendar Section */}
                          <div className="w-full md:flex-[0.9]">
                            <div className="flex items-center gap-2 mb-4">
                              <CalendarIcon className="w-4 h-4 text-blue-400" />
                              <label className="text-[11px] text-white/60 font-semibold tracking-wider uppercase">Select Date</label>
                            </div>
                            <style jsx global>{`
                              .inline-datepicker {
                                display: flex;
                                justify-content: center;
                                width: 100%;
                              }
                              .inline-datepicker .rdp {
                                --rdp-cell-size: 38px;
                                --rdp-accent-color: #3b82f6;
                                --rdp-background-color: rgba(59, 130, 246, 0.15);
                                margin: 0;
                              }
                              .inline-datepicker .rdp-day {
                                border-radius: 8px;
                                transition: all 0.2s ease;
                                font-weight: 500;
                                color: rgba(255, 255, 255, 0.8);
                                font-size: 13px;
                              }
                              .inline-datepicker .rdp-day:hover:not([disabled]) {
                                background-color: rgba(255, 255, 255, 0.08);
                                color: white;
                              }
                              .inline-datepicker .rdp-day_selected:not([disabled]) { 
                                background-color: var(--rdp-accent-color);
                                color: white;
                                font-weight: 600;
                              }
                              .inline-datepicker .rdp-day_selected:hover:not([disabled]) { 
                                background-color: #2563eb;
                              }
                              .inline-datepicker .rdp-day_today {
                                font-weight: bold;
                                color: #60a5fa;
                              }
                              .inline-datepicker .rdp-head_cell {
                                color: rgba(255, 255, 255, 0.4);
                                font-size: 11px;
                                text-transform: uppercase;
                                font-weight: 600;
                                letter-spacing: 0.05em;
                                padding-bottom: 12px;
                              }
                              .inline-datepicker .rdp-caption {
                                padding-bottom: 16px;
                                display: flex;
                                align-items: center;
                                justify-content: space-between;
                              }
                              .inline-datepicker .rdp-caption_label {
                                color: white;
                                font-size: 15px;
                                font-weight: 600;
                              }
                              .inline-datepicker .rdp-nav_button {
                                color: rgba(255, 255, 255, 0.6);
                                border-radius: 8px;
                                background: rgba(255, 255, 255, 0.03);
                                border: 1px solid transparent;
                                transition: all 0.2s;
                              }
                              .inline-datepicker .rdp-nav_button:hover {
                                background: rgba(255, 255, 255, 0.08);
                                color: white;
                              }
                            `}</style>
                            <div className="inline-datepicker p-4 sm:p-5 bg-white/[0.02] rounded-[16px] border border-white/[0.04]">
                              <DayPicker
                                mode="single"
                                selected={schedDate}
                                onSelect={setSchedDate}
                                fromDate={new Date(new Date().setHours(0, 0, 0, 0))}
                                styles={dayPickerStyles}
                              />
                            </div>

                            {/* Optional Notes */}
                            <div className="mt-6">
                              <label className="text-[11px] text-white/60 font-semibold tracking-wider uppercase flex items-center gap-2 mb-3">
                                <MessageSquare className="w-3.5 h-3.5 text-blue-400" /> Optional Notes
                              </label>
                              <textarea
                                value={schedNotes}
                                onChange={(e) => setSchedNotes(e.target.value)}
                                placeholder="Add context for the interview..."
                                className="w-full h-24 bg-white/[0.02] hover:bg-white/[0.04] border border-white/5 rounded-xl p-4 text-sm text-white/90 placeholder:text-white/30 focus:outline-none focus:border-blue-500/50 transition-all resize-none"
                              />
                            </div>
                          </div>

                          {/* RIGHT: Time Selection Section */}
                          <div className="w-full md:flex-[1.1]">
                            <div className="flex items-center gap-2 mb-4">
                              <Clock className="w-4 h-4 text-blue-400" />
                              <label className="text-[11px] text-white/60 font-semibold tracking-wider uppercase">Select Time</label>
                            </div>
                            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                              {[
                                '09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', 
                                '12:00 PM', '12:30 PM', '01:00 PM', '01:30 PM', '02:00 PM', '02:30 PM', 
                                '03:00 PM', '03:30 PM', '04:00 PM', '04:30 PM', '05:00 PM', '05:30 PM', 
                                '06:00 PM', '06:30 PM', '07:00 PM', '07:30 PM', '08:00 PM', '08:30 PM',
                                '09:00 PM', '09:30 PM', '10:00 PM', '10:30 PM', '11:00 PM', '11:30 PM', 
                                '12:00 AM'
                              ].map((t) => (
                                <button
                                  key={t}
                                  onClick={() => setSchedTime(t)}
                                  className={`py-2.5 px-3 flex items-center justify-center rounded-xl text-[12px] font-medium transition-colors focus:outline-none whitespace-nowrap ${
                                    schedTime === t 
                                      ? 'bg-blue-500 text-white shadow-sm' 
                                      : 'bg-white/[0.03] text-white/60 hover:bg-white/[0.08] hover:text-white border border-transparent hover:border-white/5'
                                  }`}
                                >
                                  {t}
                                </button>
                              ))}
                            </div>
                            
                            <div className="mt-6">
                              <label className="text-[11px] text-white/60 font-semibold tracking-wider uppercase flex items-center gap-2 mb-3">
                                <Bell className="w-3.5 h-3.5 text-blue-400" /> Reminder
                              </label>
                              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                                {[
                                  { id: '10_min', label: '10 min' },
                                  { id: '30_min', label: '30 min' },
                                  { id: '1_hour', label: '1 hour' },
                                  { id: '1_day', label: '1 day' },
                                ].map((opt) => (
                                  <button
                                    key={opt.id}
                                    onClick={() => setSchedReminder(opt.id)}
                                    className={`py-2.5 px-3 flex items-center justify-center rounded-xl text-[12px] font-medium transition-colors focus:outline-none whitespace-nowrap ${
                                      schedReminder === opt.id 
                                        ? 'bg-blue-500 text-white shadow-sm' 
                                        : 'bg-white/[0.03] text-white/60 hover:bg-white/[0.08] hover:text-white border border-transparent hover:border-white/5'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>

                      </div>

                      {/* Footer — anchored */}
                      <div className="flex items-center justify-between px-6 py-4 border-t border-white/8 flex-shrink-0 bg-[#1c1c1e]/95 backdrop-blur-xl">
                        <button
                          onClick={() => setModalView('insight')}
                          className="text-white/50 hover:text-white text-[13px] font-medium py-2.5 px-5 rounded-xl hover:bg-white/5 border border-transparent hover:border-white/5 transition-all"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => {
                            if (!schedDate) return
                            setScheduledInfo(prev => ({
                              ...prev,
                              [si.id]: {
                                date: format(schedDate, 'MMM d'),
                                time: schedTime
                              }
                            }))
                            if (typeof window !== 'undefined') {
                              const saved = JSON.parse(localStorage.getItem('mindpex_schedules') || '[]')
                              saved.push({
                                id: Math.random().toString(36).substr(2, 9),
                                date: format(schedDate, 'yyyy-MM-dd'),
                                time: schedTime,
                                reminder: schedReminder,
                                notes: schedNotes,
                                employeeName: selectedIntervention ? getEmployeeName(parseInt(selectedIntervention.id)) : '',
                                createdAt: new Date().toISOString(),
                                status: 'pending'
                              })
                              localStorage.setItem('mindpex_schedules', JSON.stringify(saved))
                            }
                            showToast('Interview scheduled successfully', 'green')
                            setModalView('insight')
                          }}
                          className="bg-blue-500 hover:bg-blue-600 text-white text-[13px] font-medium py-2.5 px-6 rounded-xl active:scale-[0.98] transition-all shadow-[0_2px_12px_rgba(59,130,246,0.25)]"
                        >
                          Confirm Schedule
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Footer - Primary CTA */}
                <div className={modalView === 'insight' ? "border-t border-white/5 px-5 py-3 sticky bottom-0 bg-[#1c1c1e]/95 backdrop-blur-xl z-10 rounded-b-[28px]" : "hidden"}>
                  {caseStatus === 'idle' ? (
                    <motion.button
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.99 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      onClick={() => {
                        setCaseStatus('in_progress')
                        setModalView('intervention')
                      }}
                      className="group w-full flex items-center justify-center gap-3 bg-[#1d3a5c]/40 hover:bg-[#1d3a5c]/60 border border-[#3b82f6]/20 hover:border-[#3b82f6]/35 rounded-xl px-4 py-3 transition-all duration-300 ease-out"
                    >
                      <div className="w-6 h-6 rounded-md bg-[#3b82f6]/15 border border-[#3b82f6]/20 flex items-center justify-center flex-shrink-0">
                        <ArrowRight className="w-3 h-3 text-[#60a5fa]/70" />
                      </div>
                      <span className="text-xs font-semibold text-white/85 leading-none">Start Intervention</span>
                      <span className="text-white/12 text-[10px] leading-none select-none">·</span>
                      <span className="text-[10px] text-[#60a5fa]/60 font-medium leading-none">Protect ₹4.8 L</span>
                      <ArrowRight className="w-3 h-3 text-[#60a5fa]/25 group-hover:text-[#60a5fa]/55 group-hover:translate-x-0.5 transition-all duration-300 flex-shrink-0" />
                    </motion.button>
                  ) : caseStatus === 'in_progress' ? (
                    <div className="flex gap-2">
                      <button
                        onClick={() => setModalView('intervention')}
                        className="flex-1 font-semibold text-sm py-3 rounded-xl transition-all bg-[#B58342] hover:bg-[#d4a05a] text-white shadow-lg"
                      >
                        Resume Intervention
                      </button>
                    </div>
                  ) : caseStatus === 'completed' ? (
                    <button
                      onClick={() => {
                        updateInterventionStatus(si.id, 'closed')
                        setCaseStatus('idle')
                        setModalView('insight')
                        setShowActionsModal(false)
                        showToast('Case marked done — moved to Case History', 'green')
                      }}
                      className="w-full font-semibold text-sm py-3 rounded-xl transition-all bg-green-500/20 hover:bg-green-500/30 border border-green-500/30 text-green-400"
                    >
                      Mark Done ✓
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </>,
          document.body
        );})()
      }


    </div>
  )
}

const RiskOverviewPanel = memo(({ intervention }: { intervention: PriorityIntervention }) => {
  const getConfidenceColor = (confidence: string) => {
    switch (confidence) {
      case 'High': return 'bg-[#B58342]/20 text-[#B58342] border-[#B58342]/30'
      case 'Medium': return 'bg-slate-400/10 text-slate-400 border-slate-400/20'
      case 'Low': return 'bg-white/5 text-white/40 border-white/10'
      default: return 'bg-white/5 text-white/40 border-white/10'
    }
  }

  const isCritical = intervention.riskProbability > 0.85 && intervention.confidence === 'High'

  return (
    <div className="mt-4 bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4">
      <div className="flex flex-col gap-4">
        {/* Risk Score & Progress Bar */}
        <div className="space-y-2">
          <div className="flex justify-between items-center text-[11px] uppercase tracking-wider font-medium">
            <span className="text-white/50">Risk Probability</span>
            <span className={isCritical ? 'text-red-400/80' : 'text-[#B58342]'}>
              {Math.round(intervention.riskProbability * 100)}%
            </span>
          </div>
          <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ease-out ${isCritical ? 'bg-red-400/60' : 'bg-[#B58342]'}`}
              style={{ width: `${intervention.riskProbability * 100}%` }}
            />
          </div>
        </div>

        {/* Metadata Grid */}
        <div className="grid grid-cols-3 gap-4 pt-1">
          <div>
            <p className="text-[10px] text-white/40 uppercase tracking-tighter mb-1.5 font-medium">Confidence</p>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getConfidenceColor(intervention.confidence)}`}>
              {intervention.confidence}
            </span>
          </div>
          <div className="flex flex-col items-center justify-center text-center">
            <p className="text-[10px] text-white/40 uppercase tracking-tighter mb-1.5 font-medium">Data Window</p>
            <span className="text-white/80 text-[11px] font-medium leading-none">Last 14 Days</span>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-white/40 uppercase tracking-tighter mb-1.5 font-medium">Signals</p>
            <span className="text-white/80 text-[11px] font-medium leading-none">{intervention.signalsUsed} of 7</span>
          </div>
        </div>
      </div>
    </div>
  )
})
RiskOverviewPanel.displayName = 'RiskOverviewPanel'

interface RetentionValueAtRiskProps {
  totalValueAtRisk?: number;
  replacementCost?: number;
  productivityLoss?: number;
  rampUpCost?: number;
  riskProbability?: number;
  isLoading?: boolean;
}

const RetentionValueAtRisk = memo(({
  totalValueAtRisk,
  replacementCost,
  productivityLoss,
  rampUpCost,
  riskProbability,
  isLoading
}: RetentionValueAtRiskProps) => {
  const [displayValue, setDisplayValue] = useState(0);
  const animFrameRef = useRef<number>(0);

  useEffect(() => {
    if (!totalValueAtRisk || isLoading) return;
    
    let startTimestamp: number | null = null;
    const duration = 600;

    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 4);
      setDisplayValue(Math.floor(easeOut * totalValueAtRisk));
      
      if (progress < 1) {
        animFrameRef.current = window.requestAnimationFrame(step);
      }
    };
    
    animFrameRef.current = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(animFrameRef.current);
  }, [totalValueAtRisk, isLoading]);

  const formatINR = (value?: number) => {
    if (value === undefined || value === null) return '₹0 L';
    return `₹${Number(value / 100000).toFixed(1)} L`;
  };

  const isDataEmpty = !totalValueAtRisk && !isLoading;

  return (
    <div className="mt-3 bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl py-5 px-4 animate-in fade-in duration-300 ease-out fill-mode-forwards">
      {/* Header */}
      <div className="flex justify-between items-start mb-5">
        <div>
          <h3 className="text-[12px] font-semibold text-white/90 flex items-center gap-1.5">
            Retention Value at Risk
            <div className="relative flex items-center group">
              <Info className="h-3.5 w-3.5 text-white/40 hover:text-white/70 transition-colors cursor-help" />
              <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 hidden group-hover:block w-56 p-2.5 bg-[#111111] backdrop-blur-xl border border-white/10 rounded-lg text-[10px] text-white/80 leading-relaxed shadow-xl text-center z-50 normal-case tracking-normal font-normal">
                Estimate includes replacement cost, productivity loss, and ramp-up time based on role, salary, and benchmarks.
                <div className="absolute left-1/2 -translate-x-1/2 top-full w-0 h-0 border-x-4 border-x-transparent border-t-4 border-t-white/10"></div>
              </div>
            </div>
          </h3>
          <p className="text-[10px] text-white/60 mt-0.5 max-w-[180px] leading-tight">
            Financial impact if this employee exits
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="animate-pulse space-y-6">
          <div className="mx-auto w-32 h-10 bg-white/10 rounded-lg"></div>
          <div className="grid grid-cols-3 gap-2">
            <div className="h-12 bg-white/10 rounded-lg"></div>
            <div className="h-12 bg-white/10 rounded-lg"></div>
            <div className="h-12 bg-white/10 rounded-lg"></div>
          </div>
        </div>
      ) : isDataEmpty ? (
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <p className="text-white/40 text-xs italic max-w-[220px]">
            Financial impact will be available after sufficient data is collected.
          </p>
        </div>
      ) : (
        <>
          {/* Main Value */}
          <div className="text-center mb-6">
            <div className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-white to-white/70 bg-clip-text text-transparent tracking-tight tabular-nums">
              {formatINR(displayValue)}
            </div>
            <p className="text-[11px] text-slate-400 mt-1 font-medium">Potential loss if employee exits</p>
            {riskProbability !== undefined && (
              <div className="mt-2.5 flex flex-col items-center">
                <p className="text-[12px] text-white/80 font-semibold">
                  Risk-adjusted impact: <span className="text-white font-bold">{formatINR(displayValue * riskProbability)}</span>
                </p>
                <p className="text-[10px] text-white/50 mt-0.5">
                  Based on {Math.round(riskProbability * 100)}% attrition probability
                </p>
              </div>
            )}
          </div>

          <div className="w-full h-px bg-white/5 my-5"></div>

          {/* Breakdown Row */}
          <div className="grid grid-cols-3 gap-2 text-center mb-5">
            <div className="flex flex-col items-center">
              <span className="text-white/90 font-semibold text-xs mb-0.5 tabular-nums cursor-default hover:text-white transition-colors duration-200">{formatINR(replacementCost)}</span>
              <span className="text-white/40 text-[9px] uppercase tracking-wider leading-tight">Replacement</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-white/90 font-semibold text-xs mb-0.5 tabular-nums cursor-default hover:text-white transition-colors duration-200">{formatINR(productivityLoss)}</span>
              <span className="text-white/40 text-[9px] uppercase tracking-wider leading-tight">Productivity</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-white/90 font-semibold text-xs mb-0.5 tabular-nums cursor-default hover:text-white transition-colors duration-200">{formatINR(rampUpCost)}</span>
              <span className="text-white/40 text-[9px] uppercase tracking-wider leading-tight">Ramp-up</span>
            </div>
          </div>

          {/* Value Line */}
          <div className="bg-green-400/10 rounded-lg p-3 text-center border border-green-400/20">
            <p className="text-green-400 text-[11px] font-semibold tracking-wide">
              Potential savings: {formatINR(totalValueAtRisk)}
            </p>
          </div>
        </>
      )}
    </div>
  )
})
RetentionValueAtRisk.displayName = 'RetentionValueAtRisk'

const SignalBreakdownAccordion = memo(({ signals }: { signals: PriorityIntervention['signals'] }) => {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="mt-2">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-3 bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl hover:bg-white/10 transition-all text-left"
      >
        <div className="flex items-center gap-2">
          <div className="flex -space-x-1">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-400/60" />
            <div className="w-1.5 h-1.5 rounded-full bg-amber-400/60" />
            <div className="w-1.5 h-1.5 rounded-full bg-slate-400/60" />
          </div>
          <span className="text-[11px] uppercase tracking-wider font-semibold text-white/60">
            Multi-Signal Disclosure
          </span>
        </div>
        {isOpen ? <ChevronUp className="h-3.5 w-3.5 text-white/40" /> : <ChevronDown className="h-3.5 w-3.5 text-white/40" />}
      </button>

      {isOpen && (
        <div className="mt-2 bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden animate-in slide-in-from-top-2 duration-200">
          <div className="p-4 space-y-3">
            {signals.map((signal, index) => (
              <div key={index} className="flex items-center justify-between text-[11px] font-medium">
                <div className="flex items-center gap-2 text-white/70">
                  <span className={signal.trend === 'up' ? 'text-blue-400' : 'text-amber-400'}>
                    {signal.trend === 'up' ? '↑' : '↓'}
                  </span>
                  {signal.label}
                </div>
                <span className={`font-semibold ${signal.trend === 'up' ? 'text-blue-400/90' : 'text-amber-400/90'}`}>
                  {signal.value}
                </span>
              </div>
            ))}
          </div>
          <div className="bg-white/5 p-2 px-4 border-t border-white/5">
            <p className="text-[9px] text-white/30 italic">
              * Metrics represent quantified shifts from individual behavioral baseline.
            </p>
          </div>
        </div>
      )}
    </div>
  )
})
SignalBreakdownAccordion.displayName = 'SignalBreakdownAccordion'

const InsightTimestamp = memo(({ timestamp }: { timestamp: string }) => {
  const displayTime = () => {
    try {
      if (!timestamp) return 'Just now'
      return formatDistanceToNow(new Date(timestamp)) + ' ago'
    } catch (e) {
      return timestamp || 'Just now'
    }
  }

  return (
    <div className="text-[11px] text-white/40 font-medium">
      Insight generated: {displayTime()}
    </div>
  )
})
InsightTimestamp.displayName = 'InsightTimestamp'

const InsightFeedback = memo(({ onFeedback }: { onFeedback: (type: string) => void }) => {
  const [submitted, setSubmitted] = useState(false)

  const handleFeedback = (type: string) => {
    onFeedback(type)
    setSubmitted(true)
  }

  return (
    <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4 mt-3">
      {!submitted ? (
        <>
          <p className="text-white/60 font-medium text-[11px] uppercase tracking-wider mb-3 text-center">
            Was this insight helpful?
          </p>
          <div className="flex items-center justify-center gap-2">
            <button
              onClick={() => handleFeedback('helpful')}
              className="flex-1 flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 hover:text-white py-2 rounded-xl transition-all text-[10px] font-medium"
            >
              <span className="text-sm">👍</span> Yes
            </button>
            <button
              onClick={() => handleFeedback('not-helpful')}
              className="flex-1 flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 hover:text-white py-2 rounded-xl transition-all text-[10px] font-medium"
            >
              <span className="text-sm">👎</span> No
            </button>
            <button
              onClick={() => handleFeedback('incorrect')}
              className="flex-1 flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 hover:text-white py-2 rounded-xl transition-all text-[10px] font-medium"
            >
              <span className="text-sm">⚠</span> Incorrect
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center py-2 animate-in fade-in zoom-in-95 duration-300">
          <div className="flex items-center gap-2 text-green-400 font-semibold text-sm">
            <CheckCircle2 className="h-4 w-4" />
            <span>Feedback recorded</span>
          </div>
          <p className="text-white/40 text-[10px] mt-1">Thank you for helping us improve.</p>
        </div>
      )}
    </div>
  )
})
InsightFeedback.displayName = 'InsightFeedback'

const RiskMetaCollapsed = memo(({ intervention }: { intervention: PriorityIntervention }) => {
  const [isExpanded, setIsExpanded] = useState(false)

  const formatTime = (time?: string) => {
    try {
      if (!time) return 'Recently'
      return formatDistanceToNow(new Date(time)) + ' ago'
    } catch (e) {
      return time || 'Recently'
    }
  }

  return (
    <div className="mb-6">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center gap-2 text-slate-400 hover:text-slate-300 transition-colors text-xs mb-2"
      >
        {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        <span className="font-medium">Risk Analysis Metadata</span>
      </button>

      {isExpanded && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-white/5 rounded-lg border border-white/10 text-xs text-slate-400">
          <div>
            <p className="text-slate-500 mb-1">Risk Score</p>
            <p className="text-slate-200 font-medium">{intervention.riskProbability.toFixed(2)} ({intervention.riskProbability > 0.7 ? 'High' : intervention.riskProbability > 0.4 ? 'Moderate' : 'Low'})</p>
          </div>
          <div>
            <p className="text-slate-500 mb-1">Confidence</p>
            <p className="text-slate-200 font-medium">{intervention.confidence}</p>
          </div>
          <div>
            <p className="text-slate-500 mb-1">Data Window</p>
            <p className="text-slate-200 font-medium">Last 14 Days</p>
          </div>
          <div>
            <p className="text-slate-500 mb-1">Signals Used</p>
            <p className="text-slate-200 font-medium">{intervention.signalsUsed} of 7</p>
          </div>
          <div className="col-span-2 sm:col-span-4 border-t border-white/5 pt-2 mt-1">
            <span className="text-slate-500">Last Updated: </span>
            <span className="text-slate-300">{formatTime(intervention.generatedAt)}</span>
          </div>
        </div>
      )}
    </div>
  )
})
RiskMetaCollapsed.displayName = 'RiskMetaCollapsed'
