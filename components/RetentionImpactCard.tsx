'use client'

import { ChevronDown, ChevronRight, Sparkles, Lock, Download } from 'lucide-react'
import { useState } from 'react'
import { LineChart, Line, ResponsiveContainer, XAxis, Tooltip, YAxis } from 'recharts'

interface TimelineDataPoint {
  date: string
  value: number
}

interface SecondaryMetric {
  title: string
  value: string
  definition: string
}

interface OutcomeMetrics {
  confirmedRetentions: number
  casesInEvaluation: number
}

interface RetentionImpactCardProps {
  value: string
  label: string
  subtitle: string
  timelineData: TimelineDataPoint[]
  secondaryMetrics?: SecondaryMetric[]
  influencePercentage?: number
  influenceLabel?: string
  confidenceLevel?: 'Low' | 'Medium' | 'High'
  outcomeMetrics?: OutcomeMetrics
  lastUpdated?: string
  isLoading?: boolean
  isEmpty?: boolean
  isBaselineLocked?: boolean
  selectedFilter?: string
  onFilterChange?: (filter: string) => void
}

export default function RetentionImpactCard({ 
  value, 
  label, 
  subtitle,
  timelineData,
  secondaryMetrics,
  influencePercentage,
  influenceLabel,
  confidenceLevel,
  outcomeMetrics,
  lastUpdated,
  isLoading = false,
  isEmpty = false,
  isBaselineLocked = false,
  selectedFilter,
  onFilterChange 
}: RetentionImpactCardProps) {
  const [isCalculationExpanded, setIsCalculationExpanded] = useState(false)

  const handleExport = () => {
    console.log("Exporting PDF/CSV summary...")
    alert("Exporting ROI Summary (PDF/CSV)...")
  }

  const timeRanges = [
    '< 30 days',
    'Last 30 days',
    'Last quarter',
    'Last 6 months',
    'Year to date',
    'Custom range'
  ]

  // Custom Tooltip for the chart
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const formattedValue = new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumSignificantDigits: 3,
        notation: 'compact',
        compactDisplay: 'short'
      }).format(payload[0].value)

      return (
        <div className="bg-[#1a1a1a] border border-white/10 rounded px-2 py-1 shadow-xl">
          <p className="text-[10px] text-slate-400 mb-0.5">{label}</p>
          <p className="text-xs font-bold text-white">{formattedValue}</p>
        </div>
      )
    }
    return null
  }

  return (
    <div className="bg-gradient-to-br from-[#1a1a1a]/50 via-[#1a1a1a]/30 to-transparent backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl hover:border-white/20 transition-all duration-500 flex flex-col h-full min-h-[300px]">
      {/* Header Section */}
      <div className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center justify-between mb-0.5">
            <h2 className="text-lg font-semibold text-white">Retention Impact</h2>
            <button 
              onClick={handleExport}
              className="sm:hidden p-1.5 rounded-md bg-white/5 border border-white/10 text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              title="Export ROI (PDF/CSV)"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>
          <p className="text-slate-400 text-[11px] leading-tight opacity-70">
            {subtitle}
          </p>
        </div>

        {/* Time Range Filter & Last Updated */}
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <div className="flex flex-wrap items-center justify-end gap-2">
            {selectedFilter === 'Custom range' && (
              <div className="flex items-center gap-1.5 animate-in fade-in slide-in-from-right-2 duration-300">
                <input 
                  type="date" 
                  className="bg-white/5 border border-white/10 rounded-md px-2 py-1.5 text-[11px] text-slate-300 hover:border-white/20 focus:outline-none focus:border-[#B58342] focus:ring-1 focus:ring-[#B58342]/50 transition-colors [color-scheme:dark]"
                />
                <span className="text-slate-500 text-[10px]">-</span>
                <input 
                  type="date" 
                  className="bg-white/5 border border-white/10 rounded-md px-2 py-1.5 text-[11px] text-slate-300 hover:border-white/20 focus:outline-none focus:border-[#B58342] focus:ring-1 focus:ring-[#B58342]/50 transition-colors [color-scheme:dark]"
                />
              </div>
            )}
            
            <div className="flex items-center gap-2">
              <button 
                onClick={handleExport}
                className="hidden sm:flex p-1.5 rounded-md bg-white/5 border border-white/10 text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                title="Export ROI (PDF/CSV)"
              >
                <Download className="w-4 h-4" />
              </button>
              <div className="relative group/filter">
                <select 
                  value={selectedFilter}
                  onChange={(e) => onFilterChange?.(e.target.value)}
                  className="appearance-none bg-white/5 border border-white/10 rounded-md px-3 py-1.5 pr-8 text-[11px] text-slate-300 hover:text-white hover:bg-white/10 hover:border-white/20 transition-all duration-200 cursor-pointer focus:outline-none focus:ring-1 focus:ring-white/20"
                  defaultValue={selectedFilter ? undefined : "Last 6 months"}
                >
                  {timeRanges.map(range => (
                    <option key={range} value={range} className="bg-[#1a1a1a] text-slate-300">
                      {range}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-slate-400 pointer-events-none group-hover/filter:text-white transition-colors" />
              </div>
            </div>
          </div>
          {lastUpdated && (
            <span className="text-[9px] text-slate-500 font-medium tracking-wide">
              {lastUpdated}
            </span>
          )}
        </div>
      </div>

      {/* Main Content / Centerpiece */}
      <div className="flex-1 flex flex-col items-center justify-center p-5 -mt-4">
        {isLoading ? (
          <div className="w-full flex flex-col items-center">
            {/* Centerpiece Skeleton */}
            <div className="h-14 sm:h-16 w-48 bg-white/5 animate-pulse rounded-lg mb-4 mt-2"></div>
            <div className="h-4 w-32 bg-white/5 animate-pulse rounded mb-8"></div>
            
            {/* Chart Skeleton */}
            <div className="w-full h-[60px] sm:h-[70px] bg-white/5 animate-pulse rounded-lg mt-2 mb-8"></div>
            
            {/* Secondary Metrics Skeleton */}
            <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-4 px-1">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-28 bg-white/5 animate-pulse rounded-lg"></div>
              ))}
            </div>
            
            {/* Influence Bar Skeleton */}
            <div className="w-full h-16 bg-white/5 animate-pulse rounded-lg mt-6"></div>
          </div>
        ) : isBaselineLocked ? (
          <div className="w-full flex flex-col items-center justify-center text-center py-12 px-6">
            <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-6 shadow-[inset_0_2px_10px_rgba(0,0,0,0.2)]">
              <Lock className="h-7 w-7 text-slate-500 opacity-50" />
            </div>
            <div className="text-sm font-medium text-slate-300 mb-2">Retention impact unavailable.</div>
            <div className="text-xs text-slate-500 max-w-[280px] leading-relaxed">
              Minimum behavioural baseline required before ROI calculations become reliable.
            </div>
          </div>
        ) : isEmpty ? (
          <div className="w-full flex flex-col items-center justify-center text-center py-12 px-6">
            <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-6">
              <Sparkles className="h-8 w-8 text-slate-500 opacity-50" />
            </div>
            <div className="text-sm font-medium text-slate-300 mb-2">No retention impact recorded in this period.</div>
            <div className="text-xs text-slate-500 max-w-[280px] leading-relaxed">
              Intervention outcomes will appear once cases reach evaluation windows.
            </div>
          </div>
        ) : (
          <>
            <div className="text-center mb-6 w-full mt-2">
              <div className="text-5xl sm:text-6xl font-bold text-white mb-2 tracking-tight">
                {value}
              </div>
              <div className="text-xs sm:text-sm text-slate-400 font-medium tracking-wide opacity-70 uppercase">
                {label}
              </div>
            </div>

            {/* Impact Timeline Chart (NEW) */}
            <div className="w-full h-[60px] sm:h-[70px] mt-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={timelineData} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
              <XAxis 
                dataKey="date" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#94a3b8', fontSize: 10, opacity: 0.8 }}
                dy={5}
              />
              <YAxis hide domain={['dataMin', 'auto']} />
              <Tooltip content={<CustomTooltip />} cursor={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 1, strokeDasharray: '3 3' }} />
              <Line 
                type="monotone" 
                dataKey="value" 
                stroke="#B58342" 
                strokeWidth={2} 
                dot={{ r: 3, fill: '#1a1a1a', stroke: '#B58342', strokeWidth: 2 }} 
                activeDot={{ r: 4, fill: '#B58342', stroke: '#fff', strokeWidth: 1 }}
                isAnimationActive={true}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Secondary Metric Row (NEW) */}
        {secondaryMetrics && secondaryMetrics.length > 0 && (
          <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8 px-1">
            {secondaryMetrics.map((metric, idx) => (
              <div key={idx} className="group relative bg-[#1a1a1a]/40 border border-white/10 rounded-lg p-4 hover:border-white/20 hover:bg-[#1a1a1a]/60 transition-all duration-300 flex flex-col justify-between h-full">
                <div>
                  <h4 className="text-[10px] sm:text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wide opacity-80">{metric.title}</h4>
                  <div className="text-xl sm:text-2xl font-bold text-white mb-2">{metric.value}</div>
                </div>
                <p className="text-[9px] sm:text-[10px] text-slate-500 leading-tight opacity-70 border-t border-white/5 pt-2 mt-auto">
                  {metric.definition}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Intervention Influence Indicator (NEW) */}
        {influencePercentage !== undefined && (
          <div className="w-full mt-6 bg-[#1a1a1a]/40 border border-white/5 rounded-lg p-4 group" title="Estimated contribution of HR interventions to retention outcomes based on historical intervention patterns.">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-medium text-slate-300">Intervention Influence</h4>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#B58342] bg-[#B58342]/10 px-2 py-0.5 rounded">
                  {influenceLabel}
                </span>
                <span className="text-sm font-bold text-white">{influencePercentage}%</span>
              </div>
            </div>
            {/* Solid fill progress bar, no animation/blinking */}
            <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden">
              <div 
                className="h-full bg-[#B58342] rounded-full" 
                style={{ width: `${influencePercentage}%` }}
              />
            </div>
          </div>
        )}

        {/* Confidence Indicator (NEW) */}
        {confidenceLevel && (
          <div className="w-full mt-4 flex justify-center">
            <div className={`px-2.5 py-1 rounded-full text-[10px] font-medium tracking-wide flex items-center gap-1.5 ${
              confidenceLevel === 'Low' ? 'bg-slate-500/10 text-slate-400 border border-slate-500/20' :
              confidenceLevel === 'Medium' ? 'bg-slate-400/20 text-slate-300 border border-slate-400/30' :
              'bg-[#B58342]/10 text-[#B58342] border border-[#B58342]/20'
            }`}>
              <div className={`w-1.5 h-1.5 rounded-full ${
                confidenceLevel === 'Low' ? 'bg-slate-400' :
                confidenceLevel === 'Medium' ? 'bg-slate-300' :
                'bg-[#B58342]'
              }`} />
              Confidence Level: {confidenceLevel}
            </div>
          </div>
        )}

        {/* Outcome Classification (NEW) */}
        {outcomeMetrics && (
          <div className="w-full mt-4 flex items-center justify-center gap-4 text-[10px] text-slate-500 font-medium border-t border-white/5 pt-4">
            <div className="flex items-center gap-1.5 group/outcome relative cursor-help" title="Employee remained active after observation window.">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500/50" />
              <span>Confirmed Retentions: <span className="text-slate-300 font-semibold">{outcomeMetrics.confirmedRetentions}</span></span>
            </div>
            <div className="flex items-center gap-1.5 group/outcome relative cursor-help" title="Interventions still within evaluation period.">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500/50" />
              <span>Cases In Evaluation: <span className="text-slate-300 font-semibold">{outcomeMetrics.casesInEvaluation}</span></span>
            </div>
          </div>
        )}
          </>
        )}
      </div>

      {/* Calculation Disclosure Panel (NEW) */}
      <div className="mt-auto border-t border-white/5 bg-white/[0.02] rounded-b-xl overflow-hidden">
        <button 
          onClick={() => setIsCalculationExpanded(!isCalculationExpanded)}
          className="w-full px-5 py-3 flex items-center justify-between text-slate-400 hover:text-white transition-colors focus:outline-none"
        >
          <span className="text-[11px] font-medium tracking-wide">How this is calculated</span>
          {isCalculationExpanded ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          )}
        </button>
        
        {isCalculationExpanded && (
          <div className="px-5 pb-4 pt-1 animate-in fade-in slide-in-from-top-2 duration-300">
            <div className="bg-[#1a1a1a] border border-white/10 rounded-lg p-3 text-[10px] text-slate-400 font-mono mb-3">
              <span className="text-white block mb-1">Estimated Attrition Cost =</span>
              <div className="pl-4 text-slate-500">
                <span className="text-[#B58342]">Replacement Cost</span><br/>
                + <span className="text-[#B58342]">Ramp-up Productivity Loss</span><br/>
                + <span className="text-[#B58342]">Hiring Time Impact</span>
              </div>
            </div>
            
            <p className="text-[10px] text-slate-400 leading-relaxed mb-3">
              Replacement cost is estimated using payroll data and industry benchmark multipliers.
            </p>

            <div>
              <span className="text-[10px] font-medium text-slate-300 block mb-1.5">Data sources:</span>
              <ul className="text-[10px] text-slate-500 space-y-1 list-disc pl-4">
                <li>HRMS payroll data</li>
                <li>Hiring cost benchmarks</li>
                <li>Intervention outcome history</li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
