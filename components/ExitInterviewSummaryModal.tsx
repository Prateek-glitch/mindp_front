'use client'

import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X, CheckCircle2, BarChart3, Anchor, Clock, DollarSign } from 'lucide-react'

interface ExitInterviewSummaryModalProps {
  isOpen: boolean
  onClose: () => void
  data: any
}

export default function ExitInterviewSummaryModal({ isOpen, onClose, data }: ExitInterviewSummaryModalProps) {
  const [portalTarget, setPortalTarget] = useState<Element | null>(null)
  useEffect(() => { setPortalTarget(document.body) }, [])
  useEffect(() => {
    if (!isOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [isOpen])

  if (!isOpen || !data || !portalTarget) return null

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-[#000000]/80 backdrop-blur-sm transition-opacity" onClick={onClose}></div>
      
      <div className="relative w-full max-w-[600px] bg-[#0a0a0b] border border-white/10 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] mx-4 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">Exit Interview Summary</h2>
            <p className="text-xs text-white/50">{data.employeeName} • {data.role}</p>
          </div>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/60 hover:text-white transition-colors border border-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto custom-scrollbar">
           <div className="flex flex-col space-y-6">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-5 relative overflow-hidden">
                 <div className="absolute top-0 right-0 w-32 h-32 bg-[#B58342]/10 blur-[50px] rounded-full -mr-16 -mt-16 pointer-events-none"></div>
                 
                 <p className="text-[10px] uppercase text-[#B58342] tracking-widest font-bold mb-2">Section 1: Root Cause</p>
                 <p className="text-base text-white/90 font-semibold mb-1">{data.rootCause || 'Unknown driver'}</p>
                 <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#B58342]/20 text-[#B58342] text-[10px] font-bold border border-[#B58342]/30">{data.confidence || 'High confidence'}</span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                 <div className="bg-[#1c1c1e] border border-white/10 rounded-xl p-4">
                   <p className="text-[10px] uppercase text-white/40 tracking-widest font-bold mb-3 flex items-center gap-1.5"><BarChart3 className="w-3 h-3" /> Secondary Signals</p>
                   <ul className="space-y-2 text-xs text-white/70">
                     {(data.secondarySignals || []).map((sig: string, i: number) => (
                       <li key={i} className="flex items-start gap-2"><div className="w-1 h-1 rounded-full bg-[#B58342] mt-1.5 flex-shrink-0" /> {sig}</li>
                     ))}
                   </ul>
                 </div>

                 <div className="space-y-4">
                    <div className="bg-[#1c1c1e] border border-white/10 rounded-xl p-4">
                       <p className="text-[10px] uppercase text-white/40 tracking-widest font-bold mb-1.5 flex items-center gap-1.5"><Anchor className="w-3 h-3" /> Pattern Match</p>
                       <p className="text-sm font-medium text-amber-500/90">{data.patternMatch || 'Unknown'}</p>
                    </div>
                    <div className="bg-[#1c1c1e] border border-white/10 rounded-xl p-4">
                       <p className="text-[10px] uppercase text-white/40 tracking-widest font-bold mb-1.5 flex items-center gap-1.5"><Clock className="w-3 h-3" /> Missed Signal</p>
                       <p className="text-sm font-medium text-white/80">Predicted earlier? <span className="text-amber-400 ml-1 font-semibold">{data.missedSignal || 'No'}</span></p>
                    </div>
                 </div>
              </div>

              <div className="bg-[#1c1c1e] border border-red-500/10 rounded-xl p-4 relative overflow-hidden">
                 <div className="absolute right-0 bottom-0 p-4 opacity-5"><DollarSign className="w-12 h-12" /></div>
                 <p className="text-[10px] uppercase text-red-400/70 tracking-widest font-bold mb-1.5">Section 5: Financial Impact</p>
                 <p className="text-2xl font-bold bg-gradient-to-r from-red-400 to-amber-500 bg-clip-text text-transparent">
                   ₹{data.financialImpact ? (data.financialImpact / 100000).toFixed(1) : '6.2'} L
                 </p>
                 <p className="text-[10px] text-white/40 mt-1 uppercase tracking-wider">Includes hiring, productivity loss, ramp-up</p>
              </div>

              <div className="bg-blue-500/5 border border-blue-500/10 rounded-xl p-4 border-l-2 border-l-blue-500">
                 <p className="text-[10px] uppercase text-blue-400/80 tracking-widest font-bold mb-2 flex items-center gap-1.5">Key Insight</p>
                 <p className="text-sm text-white/90 font-medium leading-relaxed">{data.keyInsight || 'N/A'}</p>
              </div>
           </div>
        </div>
      </div>
    </div>,
    portalTarget
  )
}
