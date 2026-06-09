'use client'

import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import {
    Clock,
    Search,
    Filter,
    ChevronDown,
    Eye,
    ArrowLeft,
    Calendar,
    Shield,
    BarChart3,
    CheckCircle2,
    Plus,
    AlertCircle,
    Info
} from 'lucide-react'
import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'
import ExitInterviewModal from '@/components/ExitInterviewModal'
import ExitInterviewSummaryModal from '@/components/ExitInterviewSummaryModal'
import { PriorityIntervention } from '@/app/today/page'

type MergedIntervention = PriorityIntervention & { isExitInterview?: boolean; exitData?: any }

const RiskOverviewPanel = ({ intervention }: { intervention: PriorityIntervention }) => {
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

                <div className="grid grid-cols-3 gap-4 pt-1">
                    <div>
                        <p className="text-[10px] text-white/40 uppercase tracking-tighter mb-1.5 font-medium">Confidence</p>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getConfidenceColor(intervention.confidence)}`}>
                            {intervention.confidence}
                        </span>
                    </div>
                    <div>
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
}

const SignalBreakdownAccordion = ({ signals }: { signals: PriorityIntervention['signals'] }) => {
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
                {isOpen ? <ChevronDown className="h-3.5 w-3.5 text-white/40 rotate-180 transition-transform" /> : <ChevronDown className="h-3.5 w-3.5 text-white/40 transition-transform" />}
            </button>

            {isOpen && (
                <div className="mt-2 bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden animate-in slide-in-from-top-2 duration-200">
                    <div className="p-4 space-y-3">
                        {signals?.map((signal, index) => (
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
}

const HumanValidationLog = ({
    selectedItems = [],
    confidence,
    timestamp
}: {
    selectedItems?: string[],
    confidence: 'Low' | 'Medium' | 'High',
    timestamp?: string
}) => {
    const checklist = [
        { id: 'fatigue', label: 'I have observed visible fatigue or stress' },
        { id: 'spike', label: 'There has been a recent workload spike' },
        { id: 'performance', label: 'I’ve noticed performance fluctuation' },
        { id: 'discussion', label: 'I have had a recent 1:1 discussion' }
    ]

    return (
        <div className="bg-green-500/5 backdrop-blur-xl border border-green-500/20 rounded-2xl p-4 mt-3">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-green-400 font-semibold text-xs uppercase tracking-wider flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" />
                    Human Validation Completed
                </h3>
                {timestamp && (
                    <span className="text-white/30 text-[10px] tabular-nums">
                        {timestamp}
                    </span>
                )}
            </div>

            <div className="space-y-2 mb-4">
                {checklist.filter(item => selectedItems.includes(item.id)).map((item) => (
                    <div key={item.id} className="flex items-center gap-3 py-1">
                        <div className="w-4 h-4 rounded bg-green-500/20 flex items-center justify-center">
                            <svg className="w-3 h-3 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                        </div>
                        <span className="text-xs text-white/70">{item.label}</span>
                    </div>
                ))}
            </div>

            <div className="pt-3 border-t border-white/5 flex items-center justify-between">
                <span className="text-[10px] text-white/40">Validator: <span className="text-white/60 font-medium">HR Lead</span></span>
            </div>
        </div>
    )
}

const getRecommendedActions = (type: string) => {
    const actions: Record<string, { do: string[], instead: string[], conversation_starter: string }> = {
        burnout: {
            do: ['Schedule a 30–45 min 1:1 within the next 2 days focused on workload priorities', 'Audit and redistribute 1–2 non-critical tasks this week', 'Block 2 hours of daily focus time for the next 2 weeks'],
            instead: ['Address workload concerns first before introducing new deliverables', 'Lead with empathy in the conversation, not metrics', 'Act now rather than waiting for the next review cycle'],
            conversation_starter: '"I\'ve noticed your workload has been intense lately. Can we talk about what\'s on your plate and where I can help reduce the pressure?"'
        },
        promotion: {
            do: ['Schedule a 45 min career trajectory conversation within 3 days', 'Share a written promotion criteria checklist before the meeting', 'Assign one high-visibility project aligned to career goals this week'],
            instead: ['Provide specific timelines rather than vague reassurance', 'Acknowledge contributions explicitly before discussing growth areas', 'Offer stretch opportunities now rather than suggesting they wait'],
            conversation_starter: '"I want to understand how you\'re feeling about your growth here. What kind of work would make you feel more challenged?"'
        },
        satisfaction: {
            do: ['Schedule a 30 min informal role satisfaction check-in within 3 days', 'Identify 1–2 friction points and commit to addressing them within 2 weeks', 'Connect them with an internal mentor this week'],
            instead: ['Ask open-ended questions first rather than assuming what will help', 'Treat concerns as valid signals, not a temporary phase', 'Offer development opportunities before defaulting to compensation'],
            conversation_starter: '"I care about your experience here. What parts of your work energize you, and what feels draining right now?"'
        },
        performance: {
            do: ['Schedule a 1:1 coaching session within 3 days — frame as support', 'Co-create 2–3 measurable micro-goals for the next 14 days', 'Share 2 specific examples of recent positive contributions'],
            instead: ['Explore root causes first before drawing conclusions', 'Provide feedback privately with specific examples', 'Separate support from formal performance process'],
            conversation_starter: '"I\'ve noticed a shift in your recent work and I want to understand what\'s going on — not to evaluate, but to support you."'
        },
        commute: {
            do: ['Discuss a 2–3 day remote/hybrid arrangement within the next week', 'Propose adjusted core hours to eliminate peak commute stress', 'Research co-working space options near their location within 5 days'],
            instead: ['Lead with solutions rather than framing it as their challenge', 'Acknowledge the real impact on wellbeing and productivity', 'Offer flexibility as a retention benefit, not tied to performance'],
            conversation_starter: '"I know the commute can be a real factor. Let\'s talk about what flexibility would make the biggest difference for you."'
        }
    }
    return actions[type] || { do: [], instead: [], conversation_starter: '' }
}

// Mock closed cases for demonstration
const generateMockHistory = (): PriorityIntervention[] => {
    const patterns: Array<'burnout' | 'promotion' | 'satisfaction' | 'performance' | 'commute'> = ['burnout', 'promotion', 'satisfaction', 'performance', 'commute']

    return Array.from({ length: 12 }).map((_, i) => {
        const closedDate = new Date()
        closedDate.setDate(closedDate.getDate() - (i * 2 + 1))
        const startedDate = new Date(closedDate)
        startedDate.setDate(startedDate.getDate() - Math.floor(Math.random() * 10 + 3))

        return {
            id: `HIST-${1000 + i}`,
            employeeId: `EMP-${2000 + i}`,
            role: ['Senior Developer', 'Product Manager', 'UX Designer', 'Team Lead'][i % 4],
            detectedPattern: [
                'Engagement indicators show a downward trend',
                'Behavioral pattern shift detected',
                'Promotion Overdue relative to peer benchmarks',
                'Retention Indicator Shift'
            ][i % 4],
            whyItMatters: 'Systematic decline in engagement signals tracked over the data window.',
            recommendedAction: 'Completed 1:1 focused on professional development and workload rebalancing.',
            status: 'closed',
            daysActive: 0,
            patternType: patterns[i % patterns.length],
            baselineDays: 14,
            generatedAt: startedDate.toLocaleDateString(),
            riskProbability: 0.4 + Math.random() * 0.5,
            confidence: ['High', 'Medium', 'Low'][i % 3] as any,
            signalsUsed: Math.floor(Math.random() * 3 + 4),
            signals: [],
            startedAt: startedDate.toISOString()
        }
    })
}

export default function CaseHistoryPage() {
    const [history, setHistory] = useState<MergedIntervention[]>([])
    const [searchQuery, setSearchQuery] = useState('')
    const [filterConfidence, setFilterConfidence] = useState<'All' | 'High' | 'Medium' | 'Low'>('All')
    const [activeTab, setActiveTab] = useState<'All Cases' | 'Exit Interviews'>('All Cases')
    const [isDropdownOpen, setIsDropdownOpen] = useState(false)
    const [selectedCase, setSelectedCase] = useState<PriorityIntervention | null>(null)
    const [showSummary, setShowSummary] = useState(false)

    // Lock body scroll and portal target when modal open
    const [portalTarget, setPortalTarget] = useState<Element | null>(null)
    useEffect(() => { setPortalTarget(document.body) }, [])
    useEffect(() => {
        if (!showSummary) return
        const prev = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        return () => { document.body.style.overflow = prev }
    }, [showSummary])
    
    // Exit Interview specific state
    const [showAddExitModal, setShowAddExitModal] = useState(false)
    const [showExitSummary, setShowExitSummary] = useState(false)
    const [selectedExitData, setSelectedExitData] = useState<any>(null)

    useEffect(() => {
        const loadHistory = () => {
            if (typeof window !== 'undefined') {
                const saved = localStorage.getItem('mindpex_interventions')
                if (saved) {
                    const allInterventions: PriorityIntervention[] = JSON.parse(saved)
                    const closedCases = allInterventions.filter(i => i.status === 'closed')

                    // If we have real closed cases, show them. 
                    // To keep the UI looking full for the demo, we'll merge them with mock data if few exist.
                    if (closedCases.length > 0) {
                        setHistory([...closedCases, ...generateMockHistory().slice(0, Math.max(0, 12 - closedCases.length))])
                        return
                    }
                }
            }
            
            const generatedMock = generateMockHistory()
            const mockExitRecord: MergedIntervention = {
                id: 'HIST-9999',
                employeeId: 'EMP-9999',
                role: 'Product Designer',
                detectedPattern: '', whyItMatters: '', recommendedAction: '',
                status: 'closed', daysActive: 0, patternType: 'satisfaction', baselineDays: 14,
                riskProbability: 0, signalsUsed: 0, signals: [],
                confidence: 'High',
                startedAt: new Date().toISOString(),
                generatedAt: new Date().toLocaleDateString(),
                isExitInterview: true,
                exitData: {
                    employeeName: 'Jane Smith',
                    role: 'Product Designer',
                    rootCause: 'Manager relationship breakdown',
                    secondarySignals: ['Growth stagnation'],
                    patternMatch: 'Seen in 23% of exits in this team',
                    missedSignal: 'Yes',
                    financialImpact: 620000,
                    keyInsight: 'Delayed promotion discussions contributed significantly to attrition.',
                    confidence: 'High'
                }
            }
            
            setHistory([mockExitRecord, ...generatedMock])
        }

        loadHistory()
    }, [])

    const filteredHistory = history.filter(item => {
        if (activeTab === 'Exit Interviews' && !item.isExitInterview) return false
        if (activeTab === 'All Cases' && item.isExitInterview) return false
        
        const searchTarget = item.isExitInterview 
             ? `${item.employeeId} ${item.exitData?.employeeName} ${item.exitData?.role}`.toLowerCase()
             : `${item.employeeId} ${item.role}`.toLowerCase()
             
        const matchesSearch = searchTarget.includes(searchQuery.toLowerCase())
        
        const itemConfidence = item.isExitInterview ? item.exitData?.confidence : item.confidence
        const matchesConfidence = filterConfidence === 'All' || itemConfidence === filterConfidence
        
        return matchesSearch && matchesConfidence
    })

    const options = [
        { label: 'All Confidence', value: 'All' },
        { label: 'High Only', value: 'High' },
        { label: 'Medium Only', value: 'Medium' },
        { label: 'Low Only', value: 'Low' }
    ]

    const selectedOptionLabel = options.find(opt => opt.value === filterConfidence)?.label || 'All Confidence'

    return (
        <div className="min-h-screen bg-[#000000] text-slate-200 p-4 sm:p-8 font-[family-name:var(--font-geist-sans)]">
            {/* Inline Notification Trigger */}
            <div className="max-w-6xl mx-auto mb-6">
                <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center flex-shrink-0">
                            <AlertCircle className="w-4 h-4 text-amber-500" />
                        </div>
                        <div>
                            <p className="text-sm text-white/90 font-medium">Action Required: <span className="font-semibold text-white">Sarah Jenkins</span> recently resigned.</p>
                            <p className="text-[11px] text-white/50 mt-0.5">Capture context to improve model prediction accuracy.</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            setShowAddExitModal(true)
                        }}
                        className="bg-amber-500 hover:bg-amber-400 text-black font-semibold text-xs py-2 px-4 rounded-lg transition-all whitespace-nowrap"
                    >
                        Upload Exit Interview?
                    </button>
                </div>
            </div>

            {/* Header */}
            <div className="max-w-6xl mx-auto mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <div className="flex items-center gap-4 mb-2">
                        <Link href="/today" className="p-2 rounded-lg hover:bg-white/10 transition-colors">
                            <ArrowLeft className="h-5 w-5 text-slate-400" />
                        </Link>
                        <h1 className="text-3xl font-bold text-white tracking-tight">Case History</h1>
                    </div>
                    <p className="text-slate-500 text-sm ml-12">
                        Audit-ready archive of all completed and closed interventions.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        setShowAddExitModal(true)
                    }}
                    className="flex items-center justify-center gap-2 bg-[#B58342] hover:bg-[#d4a05a] text-white font-medium text-sm py-2.5 px-5 rounded-xl transition-all shadow-lg shadow-[#B58342]/10"
                >
                    <Plus className="w-4 h-4" /> Add Exit Interview
                </button>
            </div>

            {/* Controls */}
            <div className="max-w-6xl mx-auto mb-5 flex gap-1 bg-white/5 p-1 rounded-xl w-fit">
               <button 
                 onClick={() => setActiveTab('All Cases')}
                 className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'All Cases' ? 'bg-[#1c1c1e] text-white shadow' : 'text-white/50 hover:text-white/80'}`}
               >
                 All Cases
               </button>
               <button 
                 onClick={() => setActiveTab('Exit Interviews')}
                 className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'Exit Interviews' ? 'bg-[#1c1c1e] text-white shadow' : 'text-white/50 hover:text-white/80'}`}
               >
                 Exit Interviews
               </button>
            </div>

            <div className="max-w-6xl mx-auto mb-8 flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                    <input
                        type="text"
                        placeholder="Search by Employee ID or Role..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:border-[#B58342]/50 transition-colors"
                    />
                </div>
                <div className="flex gap-4">
                    <div className="relative">
                        {/* Custom Dropdown */}
                        <div className="relative">
                            <button
                                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                                className="flex items-center justify-between bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:border-[#B58342]/50 transition-colors min-w-[160px] text-white"
                            >
                                <span>{selectedOptionLabel}</span>
                                <ChevronDown className={`ml-2 h-4 w-4 text-slate-500 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
                            </button>

                            {isDropdownOpen && (
                                <>
                                    <div
                                        className="fixed inset-0 z-10"
                                        onClick={() => setIsDropdownOpen(false)}
                                    />
                                    <div className="absolute top-full left-0 right-0 mt-2 bg-[#1c1c1e] border border-white/10 rounded-xl overflow-hidden shadow-2xl z-20 animate-in fade-in zoom-in-95 duration-100">
                                        {options.map((opt) => (
                                            <button
                                                key={opt.value}
                                                onClick={() => {
                                                    setFilterConfidence(opt.value as any)
                                                    setIsDropdownOpen(false)
                                                }}
                                                className={`w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-black hover:text-white ${filterConfidence === opt.value ? 'bg-white/5 text-[#B58342]' : 'text-slate-300'
                                                    }`}
                                            >
                                                {opt.label}
                                            </button>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Grid */}
            <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 pb-20">
                {filteredHistory.map((item) => {
                    if (item.isExitInterview) {
                        return (
                            <div key={item.id} className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 hover:bg-white/10 transition-colors flex flex-col h-full group relative overflow-hidden">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 blur-[50px] rounded-full -mr-16 -mt-16 pointer-events-none group-hover:bg-amber-500/10 transition-all"></div>
                                <div className="flex justify-between items-start mb-5 relative">
                                    <div className="pr-4">
                                        <p className="text-[10px] text-white/50 mb-1.5 font-medium tracking-wide">{item.employeeId} • {item.exitData?.role || item.role}</p>
                                        <h3 className="text-lg font-bold text-white/90 leading-tight">Exit: {item.exitData?.rootCause || 'Unknown'}</h3>
                                    </div>
                                    <span className="px-2 py-0.5 rounded-md text-[9px] font-bold tracking-widest bg-amber-500/10 text-amber-500 border border-amber-500/20 flex-shrink-0">
                                        EXIT
                                    </span>
                                </div>
                                <div className="grid grid-cols-2 gap-4 mt-auto mb-5 relative">
                                    <div>
                                        <p className="text-[9px] text-white/40 uppercase mb-1 font-semibold tracking-wider">Confidence</p>
                                        <span className="text-white/80 text-xs font-semibold">{item.exitData?.confidence || 'High'}</span>
                                    </div>
                                    <div>
                                        <p className="text-[9px] text-white/40 uppercase mb-1 font-semibold tracking-wider">Date</p>
                                        <span className="text-white/80 text-xs font-semibold">{item.generatedAt}</span>
                                    </div>
                                </div>
                                <button 
                                    onClick={() => {
                                        setSelectedExitData(item.exitData)
                                        setShowExitSummary(true)
                                    }} 
                                    className="w-full py-2.5 rounded-lg border border-white/10 text-white/80 text-xs font-medium hover:bg-white/5 hover:text-white transition-colors flex items-center justify-center gap-2 relative"
                                >
                                    <Eye className="w-3.5 h-3.5" /> View Summary
                                </button>
                            </div>
                        )
                    }

                    return (
                        <div
                            key={item.id}
                            className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden flex transition-all hover:border-white/20 group"
                        >
                            {/* Left Accent Bar */}
                            <div className="w-1.5 bg-slate-700/50 group-hover:bg-slate-600 transition-colors" />

                            <div className="flex-1 p-5 sm:p-6">
                                <div className="flex items-start justify-between mb-4">
                                    <div className="flex flex-col">
                                        <span className="text-slate-400 text-xs mb-1 font-medium">{item.employeeId} · {item.role}</span>
                                        <p className="text-white font-semibold text-lg leading-tight">{item.detectedPattern}</p>
                                    </div>
                                    <span className="bg-green-500/10 text-green-400 border border-green-500/20 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider">
                                        CLOSED
                                    </span>
                                </div>

                                <div className="grid grid-cols-3 gap-4 mb-6">
                                    <div>
                                        <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Risk Score</p>
                                        <p className="text-slate-200 text-sm font-semibold">{Math.round(item.riskProbability * 100)}%</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Confidence</p>
                                        <p className="text-slate-200 text-sm font-semibold">{item.confidence}</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Duration</p>
                                        <p className="text-slate-200 text-sm font-semibold">
                                            {Math.floor((new Date().getTime() - new Date(item.startedAt || '').getTime()) / (1000 * 60 * 60 * 24))} Days
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between pt-4 border-t border-white/5">
                                    <div className="flex items-center gap-4 text-[10px] text-slate-500 font-medium">
                                        <div className="flex items-center gap-1.5">
                                            <Calendar className="h-3 w-3" />
                                            Started: {new Date(item.startedAt || '').toLocaleDateString()}
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <CheckCircle2 className="h-3 w-3" />
                                            Closed: {new Date().toLocaleDateString()}
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => {
                                            setSelectedCase(item as any)
                                            setShowSummary(true)
                                        }}
                                        className="flex items-center gap-2 text-[#B58342] hover:text-[#d4a05a] transition-colors text-xs font-semibold whitespace-nowrap"
                                    >
                                        <Eye className="h-3.5 w-3.5" />
                                        Case Summary
                                    </button>
                                </div>
                            </div>
                        </div>
                    )
                })}

                {filteredHistory.length === 0 && (
                    <div className="col-span-full py-20 text-center">
                        <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4 border border-white/10">
                            <Search className="h-8 w-8 text-slate-700" />
                        </div>
                        <p className="text-slate-400 font-medium">No archived cases found matching your criteria.</p>
                    </div>
                )}
            </div>

            {/* Case Summary Modal — portalled to document.body */}
            {showSummary && selectedCase && portalTarget && createPortal(
                <>
                    <div
                        className="fixed inset-0 bg-black/60 backdrop-blur-xl z-[9998] animate-in fade-in duration-200"
                        onClick={() => setShowSummary(false)}
                    />
                    <div className="fixed inset-0 z-[9999] flex items-center justify-center" onClick={() => setShowSummary(false)}>
                        <div
                            className="bg-[#1c1c1e]/80 backdrop-blur-3xl border border-white/10 rounded-[28px] shadow-[0_8px_32px_rgba(0,0,0,0.4)] max-w-3xl w-full mx-4 max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col"
                            onClick={(e) => e.stopPropagation()}
                            style={{
                                backdropFilter: 'blur(40px) saturate(180%)',
                                WebkitBackdropFilter: 'blur(40px) saturate(180%)'
                            }}
                        >
                            {/* Header */}
                            <div className="border-b border-white/5 p-5">
                                <div className="flex items-start justify-between">
                                    <div className="flex items-center gap-3">
                                        <div>
                                            <h2 className="text-base font-semibold text-white/95">
                                                Case Summary: {selectedCase.employeeId}
                                            </h2>
                                            <p className="text-white/50 text-xs mt-0.5">
                                                {selectedCase.role} · Closed on {new Date().toLocaleDateString()}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setShowSummary(false)}
                                        className="p-1 rounded-full hover:bg-white/10 transition-all text-white/60 hover:text-white/90"
                                    >
                                        <span className="text-2xl leading-none">×</span>
                                    </button>
                                </div>
                            </div>

                            {/* Content */}
                            <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
                                <RiskOverviewPanel intervention={selectedCase} />
                                <SignalBreakdownAccordion signals={selectedCase.signals} />

                                <div className="space-y-3">
                                    <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                                        <h3 className="text-white/60 font-medium text-[11px] uppercase tracking-wider mb-2">Pattern Detected</h3>
                                        <p className="text-white/90 text-sm font-medium">{selectedCase.detectedPattern}</p>
                                    </div>

                                    <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                                        <h3 className="text-white/60 font-medium text-[11px] uppercase tracking-wider mb-2">Why It Matters</h3>
                                        <p className="text-white/90 text-sm leading-relaxed">{selectedCase.whyItMatters}</p>
                                    </div>
                                </div>

                                <HumanValidationLog
                                    selectedItems={selectedCase.validationItems || ['fatigue', 'discussion']}
                                    confidence={selectedCase.confidence}
                                    timestamp={selectedCase.startedAt ? new Date(selectedCase.startedAt).toLocaleString() : undefined}
                                />

                                <div className="space-y-3">
                                    <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                                        <h3 className="text-white/60 font-medium text-[11px] uppercase tracking-wider mb-3">Intervention Actions Taken</h3>
                                        <ul className="space-y-2">
                                            {getRecommendedActions(selectedCase.patternType).do.map((action, index) => (
                                                <li key={index} className="flex items-start gap-2.5">
                                                    <CheckCircle2 className="h-4 w-4 text-green-400 mt-0.5" />
                                                    <p className="text-white/75 text-xs">{action}</p>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>
                            </div>

                            {/* Footer */}
                            <div className="border-t border-white/5 p-4 flex justify-end">
                                <button
                                    onClick={() => setShowSummary(false)}
                                    className="px-6 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white text-sm font-medium transition-all"
                                >
                                    Close Archive
                                </button>
                            </div>
                        </div>
                    </div>
                </>,
                portalTarget
            )}

            {/* Audit Footnote */}
            <div className="max-w-6xl mx-auto mt-12 pt-8 border-t border-white/5 flex items-center justify-between text-slate-500 text-[10px] uppercase tracking-widest font-semibold">
                <div className="flex items-center gap-2">
                    <Shield className="h-3 w-3" />
                    Tamper-Evident Audit Log Active
                </div>
                <div>Mindpex Platform Core v1.4.2</div>
            </div>

            <ExitInterviewModal 
               isOpen={showAddExitModal} 
               onClose={() => setShowAddExitModal(false)}
               onSave={(data) => {
                  const newRecord: MergedIntervention = {
                      id: data.id,
                      employeeId: data.employeeId,
                      role: data.role,
                      detectedPattern: '', whyItMatters: '', recommendedAction: '',
                      status: 'closed', daysActive: 0, patternType: 'burnout', baselineDays: 14,
                      riskProbability: 0, signalsUsed: 0, signals: [],
                      confidence: data.confidence,
                      startedAt: new Date().toISOString(),
                      generatedAt: data.generatedAt,
                      isExitInterview: true,
                      exitData: data
                  }
                  setHistory(prev => [newRecord, ...prev])
                  setShowAddExitModal(false)
               }}
            />

            <ExitInterviewSummaryModal 
               isOpen={showExitSummary}
               onClose={() => setShowExitSummary(false)}
               data={selectedExitData}
            />
        </div>
    )
}
