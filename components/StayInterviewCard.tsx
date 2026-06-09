'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle2, Upload, ShieldAlert, Cpu, CheckCircle, Mic, Pause, Square, Play, Minus } from 'lucide-react'
import PremiumSchedulingModal from './PremiumSchedulingModal'
import { format } from 'date-fns'

export type StayInterviewState = 'default' | 'scheduled' | 'upload_pending' | 'processing' | 'completed' | 'closed'
type RecordingState = 'idle' | 'recording' | 'paused' | 'stopped'

interface StayInterviewCardProps {
  initialState?: StayInterviewState
  employeeName: string
  onInterviewCompleted: () => void
  totalValueAtRisk?: number
  financialImpactWidget?: React.ReactNode
  onMinimizeChange?: (minimized: boolean) => void
  status?: "idle" | "in_progress" | "completed"
  onAddMemory?: (note: string) => void
  /** When true, AI has detected risk — visually elevate the card with urgency indicators */
  isAiTriggered?: boolean
  /** Risk level from AI detection, controls urgency visual weight */
  riskLevel?: 'low' | 'moderate' | 'high' | 'critical'
  /** Called when user clicks Back at the root level (no more internal history) */
  onBackToReview?: () => void
}

export default function StayInterviewCard({ 
  initialState = 'default', 
  employeeName, 
  onInterviewCompleted, 
  totalValueAtRisk = 480000,
  financialImpactWidget,
  onMinimizeChange,
  status,
  onAddMemory,
  isAiTriggered = false,
  riskLevel = 'moderate',
  onBackToReview
}: StayInterviewCardProps) {
  type ViewState = { state: StayInterviewState, step: 'menu' | 'record' | 'upload' | 'schedule' | 'guide' }
  const [history, setHistory] = useState<ViewState[]>([{ state: initialState, step: 'menu' }])
  const [historyIndex, setHistoryIndex] = useState(0)
  
  const currentState = history[historyIndex].state
  const step = history[historyIndex].step

  const setCurrentState = useCallback((state: StayInterviewState) => {
    if (currentState === state) return
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1)
      newHistory.push({ state, step })
      return newHistory
    })
    setHistoryIndex(historyIndex + 1)
  }, [currentState, step, historyIndex])

  const setStep = useCallback((newStep: 'menu' | 'record' | 'upload' | 'schedule' | 'guide') => {
    if (step === newStep) return
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1)
      newHistory.push({ state: currentState, step: newStep })
      return newHistory
    })
    setHistoryIndex(historyIndex + 1)
  }, [currentState, step, historyIndex])

  const canGoBack = historyIndex > 0
  const canGoForward = historyIndex < history.length - 1
  const goBack = () => { 
    if (canGoBack) {
      setHistoryIndex(i => i - 1)
    } else if (onBackToReview) {
      onBackToReview()
    }
  }
  const goForward = () => { if (canGoForward) setHistoryIndex(i => i + 1) }

  const [scheduledDate, setScheduledDate] = useState<string>('')
  const [interviewNotes, setInterviewNotes] = useState('')
  const [emptyError, setEmptyError] = useState(false)
  const [hrConfirmation, setHrConfirmation] = useState<'none' | 'yes' | 'partially' | 'no'>('none')
  const [correctionText, setCorrectionText] = useState('')
  const [minimized, setMinimized] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [pickedDate, setPickedDate] = useState('')
  const [hasCompletedAnalysis, setHasCompletedAnalysis] = useState(false)
  const [isSchedulingModalOpen, setIsSchedulingModalOpen] = useState(false)
  const cardBodyRef = useRef<HTMLDivElement>(null)

  useEffect(() => { setMounted(true) }, [])

  // Recording state
  const [recordingState, setRecordingState] = useState<RecordingState>('idle')
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [micError, setMicError] = useState(false)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    const d = new Date()
    d.setDate(d.getDate() + 2)
    setScheduledDate(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }))
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop())
    }
  }, [])

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0')
    const s = (secs % 60).toString().padStart(2, '0')
    return `${m}:${s}`
  }

  const startRecording = useCallback(async () => {
    if (recordingState === 'recording' || mediaRecorderRef.current?.state === 'recording') return;
    setMicError(false)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      chunksRef.current = []
      const mr = new MediaRecorder(stream)
      mediaRecorderRef.current = mr
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data) }
      mr.start(200)
      setRecordingState('recording')
      setRecordingSeconds(0)
      if (timerRef.current) clearInterval(timerRef.current)
      timerRef.current = setInterval(() => setRecordingSeconds(s => s + 1), 1000)
    } catch {
      setMicError(true)
    }
  }, [recordingState])

  const pauseRecording = useCallback(() => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.pause()
      if (timerRef.current) clearInterval(timerRef.current)
      setRecordingState('paused')
    }
  }, [])

  const resumeRecording = useCallback(() => {
    if (mediaRecorderRef.current?.state === 'paused') {
      mediaRecorderRef.current.resume()
      if (timerRef.current) clearInterval(timerRef.current)
      timerRef.current = setInterval(() => setRecordingSeconds(s => s + 1), 1000)
      setRecordingState('recording')
    }
  }, [])

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    }
    if (timerRef.current) clearInterval(timerRef.current)
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    setRecordingState('stopped')
  }, [])

  const discardRecording = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    chunksRef.current = []
    setRecordingState('idle')
    setRecordingSeconds(0)
  }, [])

  const handleSchedule = () => {
    setCurrentState('scheduled')
  }

  const handleUploadClick = () => {
    setCurrentState('upload_pending')
  }

  const handleSubmit = () => {
    if (!interviewNotes.trim()) {
      setEmptyError(true)
      return
    }
    setEmptyError(false)
    if (onAddMemory) onAddMemory(interviewNotes)
    setCurrentState('processing')
    setTimeout(() => {
      setHasCompletedAnalysis(true)
      setCurrentState('completed')
      setInterviewNotes('')
      setTimeout(() => { if (cardBodyRef.current) cardBodyRef.current.scrollTop = 0 }, 50)
    }, 2500)
  }

  const handleUploadRecording = () => {
    chunksRef.current = []
    setRecordingState('idle')
    if (onAddMemory) onAddMemory("Uploaded audio recording.")
    setCurrentState('processing')
    setTimeout(() => {
      setHasCompletedAnalysis(true)
      setCurrentState('completed')
      setTimeout(() => { if (cardBodyRef.current) cardBodyRef.current.scrollTop = 0 }, 50)
    }, 2500)
  }

  // Recording panel — rendered inside default state  
  const renderRecordingPanel = () => {
    if (recordingState === 'idle') return null
    return (
      <div className="mt-4 bg-black/30 border border-white/10 rounded-xl p-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-semibold text-white/80">Recording Stay Interview</p>
          {recordingState !== 'stopped' && (
            <div className="flex items-center gap-1.5">
              <div className={`w-2 h-2 rounded-full ${recordingState === 'recording' ? 'bg-red-500 animate-pulse' : 'bg-amber-400'}`} />
              <span className="text-[10px] text-white/60 tabular-nums">{formatTime(recordingSeconds)}</span>
            </div>
          )}
        </div>

        {recordingState !== 'stopped' ? (
          <div className="flex gap-2">
            {recordingState === 'recording' ? (
              <button
                onClick={pauseRecording}
                className="flex-1 flex items-center justify-center gap-1.5 bg-white/10 hover:bg-white/15 border border-white/20 text-white/80 text-xs font-medium py-2 rounded-lg transition-all"
              >
                <Pause className="w-3.5 h-3.5" /> Pause
              </button>
            ) : (
              <button
                onClick={resumeRecording}
                className="flex-1 flex items-center justify-center gap-1.5 bg-white/10 hover:bg-white/15 border border-white/20 text-white/80 text-xs font-medium py-2 rounded-lg transition-all"
              >
                <Play className="w-3.5 h-3.5" /> Resume
              </button>
            )}
            <button
              onClick={stopRecording}
              className="flex-1 flex items-center justify-center gap-1.5 bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-red-400 text-xs font-medium py-2 rounded-lg transition-all"
            >
              <Square className="w-3.5 h-3.5" /> Stop
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 mb-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
              <p className="text-[11px] text-green-400 font-medium">Recording saved ({formatTime(recordingSeconds)})</p>
            </div>
            <button
              onClick={handleUploadRecording}
              className="w-full bg-blue-500/80 hover:bg-blue-500 text-white font-medium text-xs py-2.5 rounded-lg transition-all"
            >
              Upload &amp; Analyze
            </button>
            <button
              onClick={discardRecording}
              className="w-full bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 font-medium text-xs py-2 rounded-lg transition-all"
            >
              Discard
            </button>
          </div>
        )}
      </div>
    )
  }

  const renderStateContent = () => {
    switch (currentState) {
      case 'default': {
        if (step === 'record') return (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <h3 className="text-sm font-semibold text-white/90 mb-4">Start Recording</h3>
            {micError && (
              <div className="mb-3 p-2.5 bg-red-500/10 border border-red-500/20 rounded-lg text-[10px] text-red-400">
                Microphone access denied. Check browser permissions and try again.
              </div>
            )}
            {recordingState === 'idle' && (
              <button
                onClick={startRecording}
                className="w-full flex items-center justify-center gap-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 font-medium text-xs py-3 rounded-lg transition-all"
              >
                <Mic className="w-3.5 h-3.5" /> Tap to Start Recording
              </button>
            )}
            {renderRecordingPanel()}
          </div>
        )

        if (step === 'upload') return (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <h3 className="text-sm font-semibold text-white/90 mb-4">Upload Interview Data</h3>
            <div className="bg-white/5 border border-dashed border-white/20 rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-white/10 transition-colors">
              <Upload className="w-5 h-5 text-white/40 mb-2" />
              <p className="text-xs font-semibold text-white/70">Upload File</p>
              <p className="text-[10px] text-white/40 mt-1">Supported: PDF, DOCX, TXT, MP3, WAV</p>
            </div>
            <div className="flex items-center gap-3 my-4">
              <div className="flex-1 h-px bg-white/10" />
              <span className="text-[10px] text-white/30 uppercase font-medium">OR Paste Notes</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>
            <textarea
              value={interviewNotes}
              onChange={(e) => { setInterviewNotes(e.target.value); if (e.target.value.trim()) setEmptyError(false) }}
              placeholder="Paste key points from the conversation..."
              className="w-full h-24 bg-black/20 border border-white/10 rounded-xl p-3 text-xs text-white/90 placeholder:text-white/30 focus:outline-none focus:border-[#B58342]/50 transition-colors resize-none"
            />
            {emptyError && (
              <p className="text-red-400 text-[10px] mt-1.5 animate-pulse">Please upload a file or paste notes to continue</p>
            )}
            <button
              onClick={handleSubmit}
              className="w-full bg-blue-500/80 hover:bg-blue-500 text-white font-medium text-xs py-3 rounded-lg transition-all mt-4"
            >
              Submit &amp; Analyze
            </button>
          </div>
        )

        if (step === 'schedule') return (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <h3 className="text-sm font-semibold text-white/90 mb-4">Mark as Scheduled</h3>
            <div className="mb-5">
              <label className="text-[10px] text-white/50 uppercase tracking-wider font-semibold block mb-2">Select Interview Date</label>
              <input
                type="date"
                min={new Date().toISOString().split('T')[0]}
                value={pickedDate}
                onChange={(e) => setPickedDate(e.target.value)}
                className="w-full bg-black/30 border border-white/10 rounded-xl p-3 text-sm text-white/90 focus:outline-none focus:border-[#B58342]/50 transition-colors [color-scheme:dark]"
              />
            </div>
            <button
              onClick={() => {
                if (pickedDate) {
                  const d = new Date(pickedDate + 'T00:00:00')
                  setScheduledDate(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }))
                }
                setCurrentState('scheduled')
              }}
              className="w-full bg-[#B58342] hover:bg-[#d4a05a] text-white font-medium text-xs py-3 rounded-lg transition-all shadow-lg shadow-[#B58342]/10"
            >
              Confirm Schedule
            </button>
          </div>
        )

        if (step === 'guide') return (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <h3 className="text-sm font-semibold text-white/90 mb-4">Interview Guide</h3>
            <div className="bg-white/5 border border-white/10 rounded-xl p-4 space-y-3 mb-4">
              <p className="text-[10px] text-white/40 uppercase tracking-wider font-semibold">Suggested Questions</p>
              <ul className="space-y-2 text-xs text-white/70 list-disc pl-4">
                <li>What aspects of your role are most fulfilling?</li>
                <li>What would make you more likely to stay long-term?</li>
                <li>Are there any blockers to your growth here?</li>
                <li>How would you describe your relationship with your manager?</li>
              </ul>
            </div>
            <button className="w-full bg-[#B58342] hover:bg-[#d4a05a] text-white font-medium text-xs py-3 rounded-lg transition-all shadow-lg shadow-[#B58342]/10">
              Download as PDF
            </button>
          </div>
        )

        // step === 'menu'
        // HYBRID UX: Contextual + Always Accessible
        // - AI suggests (isAiTriggered) → visually elevated
        // - HR controls → always accessible, clean menu
        const urgencyConfig = {
          low: { border: 'border-white/10', bg: '', label: '', dot: '' },
          moderate: { border: 'border-amber-400/20', bg: 'bg-amber-400/5', label: 'Conduct within 7 days', dot: 'bg-amber-400/60' },
          high: { border: 'border-amber-400/30', bg: 'bg-amber-400/5', label: 'Recommended within 3 days', dot: 'bg-amber-400 animate-pulse' },
          critical: { border: 'border-red-400/30', bg: 'bg-red-400/5', label: 'Urgent — act within 48 hours', dot: 'bg-red-400 animate-pulse' },
        }
        const urgency = isAiTriggered ? urgencyConfig[riskLevel] : urgencyConfig.low

        return (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            {/* Header: Contextual — elevated when AI triggered, subtle otherwise */}
            <div className="flex items-start justify-between mb-4">
              <div>
                {isAiTriggered ? (
                  <>
                    <h3 className="text-sm font-semibold text-amber-400 flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${urgency.dot}`} />
                      Stay Interview Recommended
                    </h3>
                    <p className="text-xs text-white/50 mt-1">{urgency.label}</p>
                  </>
                ) : (
                  <>
                    <h3 className="text-sm font-semibold text-white/80">Stay Interview</h3>
                    <p className="text-xs text-white/40 mt-1">Record, upload, or schedule an interview</p>
                  </>
                )}
              </div>
              <div className={`flex items-center gap-1.5 px-2 py-1 ${isAiTriggered ? 'bg-amber-400/10 border-amber-400/20' : 'bg-white/5 border-white/10'} border rounded-full group cursor-help relative`}>
                <div className={`w-1.5 h-1.5 rounded-full ${isAiTriggered ? urgency.dot : 'bg-white/30'}`} />
                <span className={`text-[10px] font-medium ${isAiTriggered ? 'text-amber-400/80' : 'text-white/40'}`}>Not started</span>
                <div className="absolute right-0 bottom-full mb-2 hidden group-hover:block w-48 p-2 bg-[#111111] backdrop-blur-xl border border-white/10 rounded-lg text-[10px] text-white/80 leading-relaxed shadow-xl text-center z-50">
                  Interviews help validate risk signals and improve retention accuracy
                </div>
              </div>
            </div>

            {/* AI Urgency Banner — only when AI triggered */}
            {isAiTriggered && riskLevel !== 'low' && (
              <div className={`${urgency.bg} border ${urgency.border} rounded-xl p-3 mb-3 flex items-center gap-2`}>
                <ShieldAlert className={`w-3.5 h-3.5 flex-shrink-0 ${riskLevel === 'critical' ? 'text-red-400' : 'text-amber-400/70'}`} />
                <p className={`text-[10px] ${riskLevel === 'critical' ? 'text-red-400/80' : 'text-amber-400/70'}`}>
                  AI detected behavioral signals suggesting elevated risk. A stay interview will help validate and inform next steps.
                </p>
              </div>
            )}

            {/* Action Menu — same pipeline regardless of trigger source */}
            <div className="flex flex-col gap-3 mt-4">
              <button
                onClick={() => setStep('record')}
                className="w-full flex items-center justify-center gap-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 font-semibold text-xs py-3.5 rounded-xl transition-all hover:scale-[1.01] duration-200 active:scale-[0.99] shadow-sm shadow-red-500/5"
              >
                <Mic className="w-3.5 h-3.5" /> Start Recording
              </button>
              <button
                onClick={() => setStep('upload')}
                className="w-full flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 font-semibold text-xs py-3.5 rounded-xl transition-all hover:scale-[1.01] duration-200 active:scale-[0.99]"
              >
                <Upload className="w-3.5 h-3.5 text-white/60" /> Upload Data
              </button>
              <button
                onClick={() => setIsSchedulingModalOpen(true)}
                className="w-full flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 font-semibold text-xs py-3.5 rounded-xl transition-all hover:scale-[1.01] duration-200 active:scale-[0.99]"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-white/60" /> Mark as Scheduled
              </button>
              <button
                onClick={() => setStep('guide')}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-[#B58342] to-[#d4a05a] hover:brightness-110 text-white font-bold text-xs py-3.5 rounded-xl transition-all hover:scale-[1.01] duration-200 active:scale-[0.99] shadow-md shadow-[#B58342]/20"
              >
                <Cpu className="w-3.5 h-3.5" /> Download Interview Guide
              </button>
            </div>
          </div>
        )
      }

      case 'scheduled':
        return (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 flex flex-col h-full">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-green-400 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" /> Interview Scheduled
                </h3>
                <p className="text-xs text-white/50 mt-1">Scheduled date: <span className="text-white/80">{scheduledDate}</span></p>
              </div>
            </div>

            <div className="bg-amber-400/5 border border-amber-400/10 text-amber-400/70 text-[10px] p-2.5 rounded-lg mb-4 flex items-start gap-2">
              <ShieldAlert className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
              <p>Interview pending — don&apos;t forget to upload insights after your conversation.</p>
            </div>
            
            <div className="flex flex-col gap-2 mt-auto">
              <button className="w-full bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 font-medium text-xs py-3 rounded-lg transition-all">
                Download Guide
              </button>
              <button 
                onClick={handleUploadClick}
                className="w-full bg-[#B58342] hover:bg-[#d4a05a] text-white font-medium text-xs py-3 rounded-lg transition-all shadow-lg shadow-[#B58342]/10"
              >
                Upload Interview Data
              </button>
            </div>
          </div>
        )

      case 'upload_pending':
        return (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <h3 className="text-sm font-semibold text-white/90 mb-4">Upload Interview Data</h3>
            
            <div className="bg-white/5 border border-dashed border-white/20 rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-white/10 transition-colors">
               <Upload className="w-5 h-5 text-white/40 mb-2" />
               <p className="text-xs font-semibold text-white/70">Upload File</p>
               <p className="text-[10px] text-white/40 mt-1">Supported: PDF, DOCX, TXT, MP3, WAV</p>
            </div>
            
            <div className="flex items-center gap-3 my-4">
              <div className="flex-1 h-px bg-white/10" />
              <span className="text-[10px] text-white/30 uppercase font-medium">OR Paste Notes</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>

            <textarea 
              value={interviewNotes}
              onChange={(e) => {
                setInterviewNotes(e.target.value)
                if (e.target.value.trim()) setEmptyError(false)
              }}
              placeholder="Paste key points from the conversation (recommended: include employee concerns, tone, and specific issues)"
              className="w-full h-24 bg-black/20 border border-white/10 rounded-xl p-3 text-xs text-white/90 placeholder:text-white/30 focus:outline-none focus:border-[#B58342]/50 transition-colors resize-none"
            />
            {emptyError && (
              <p className="text-red-400 text-[10px] mt-1.5 animate-pulse">Please upload a file or paste notes to continue</p>
            )}

            <div className="bg-[#B58342]/10 border border-[#B58342]/20 rounded-lg p-3 mt-3">
              <p className="text-[10px] text-[#B58342] font-semibold mb-1">Better inputs = better recommendations.</p>
              <ul className="text-[9px] text-white/50 space-y-1 list-disc pl-3">
                <li>What {employeeName.split(' ')[0]} is unhappy about</li>
                <li>Specific examples discussed</li>
                <li>Any direct quotes</li>
              </ul>
            </div>

            <button 
              onClick={handleSubmit}
              className="w-full bg-blue-500/80 hover:bg-blue-500 text-white font-medium text-xs py-3 rounded-lg transition-all mt-4"
            >
              Submit & Analyze
            </button>
          </div>
        )

      case 'processing':
        return (
          <div className="animate-in fade-in fill-mode-forwards duration-500 flex flex-col items-center justify-center py-10">
            <Cpu className="w-8 h-8 text-blue-400/80 animate-pulse mb-4" />
            <div className="space-y-2 text-center">
              <p className="text-xs text-white/80 font-medium animate-pulse">Analyzing interview...</p>
              <p className="text-[10px] text-white/40">Extracting signals & mapping retention drivers.</p>
            </div>
          </div>
        )

      case 'completed':
        return (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 flex flex-col gap-4">

            {/* ── Header ── */}
            <div className="flex items-center justify-between pb-3 border-b border-white/5">
              <div>
                <h3 className="text-sm font-bold text-green-400 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" /> Analysis Complete
                </h3>
                <p className="text-[10px] text-white/40 mt-0.5">AI-generated insights from stay interview</p>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-green-500/10 border border-green-500/20 text-[9px] font-bold text-green-400 uppercase tracking-widest">Done</span>
            </div>

            {/* ── Risk Score Banner ── */}
            <div className="bg-gradient-to-r from-amber-500/10 to-amber-400/5 border border-amber-400/20 rounded-2xl p-4 flex items-center justify-between">
              <div>
                <p className="text-[9px] uppercase tracking-widest text-amber-500/70 font-bold mb-1">Retention Risk Score</p>
                <p className="text-3xl font-bold text-amber-400">72<span className="text-lg font-medium text-amber-400/60">/100</span></p>
                <p className="text-[10px] text-white/50 mt-1">Moderate — action needed within 7 days</p>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <div className="text-right">
                  <p className="text-[9px] text-white/40 uppercase tracking-wider">Likelihood to stay</p>
                  <p className="text-xl font-bold text-white">68<span className="text-sm text-white/50">%</span></p>
                </div>
                <div className="w-24 h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-amber-500 to-amber-400 rounded-full" style={{ width: '68%' }} />
                </div>
              </div>
            </div>

            {/* ── Key Signals ── */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
              <p className="text-[9px] uppercase tracking-widest text-white/40 font-bold mb-3">Key Signals Detected</p>
              <div className="space-y-2.5">
                {[
                  { label: 'Growth stagnation', level: 'High', color: 'text-red-400 bg-red-500/10 border-red-500/20' },
                  { label: 'Manager bandwidth issues', level: 'Medium', color: 'text-amber-400 bg-amber-500/10 border-amber-500/20' },
                  { label: 'Compensation dissatisfaction', level: 'Medium', color: 'text-amber-400 bg-amber-500/10 border-amber-500/20' },
                ].map((sig, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-white/30 flex-shrink-0" />
                      <p className="text-xs text-white/80">{sig.label}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-md text-[9px] font-bold border ${sig.color}`}>{sig.level}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Financial Impact ── */}
            {financialImpactWidget && (
              <div>{financialImpactWidget}</div>
            )}

            {/* Intervention guidance is provided via the modal's Blue/Red cards */}

            {/* ── HR Confirmation ── */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
              <p className="text-[9px] uppercase tracking-widest text-white/40 font-bold mb-1">HR Confirmation</p>
              <p className="text-[11px] text-white/60 mb-3">Does this reflect the actual situation?</p>
              <div className="grid grid-cols-3 gap-2">
                {(['yes', 'partially', 'no'] as const).map((val) => {
                  const labels = { yes: '✓ Accurate', partially: '~ Partial', no: '✕ Incorrect' }
                  const active = {
                    yes: 'bg-green-500/20 text-green-300 border-green-500/30',
                    partially: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
                    no: 'bg-red-500/20 text-red-300 border-red-500/30',
                  }
                  return (
                    <button
                      key={val}
                      onClick={() => setHrConfirmation(val)}
                      className={`py-2 text-[10px] font-bold rounded-lg border transition-all ${
                        hrConfirmation === val ? active[val] : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'
                      }`}
                    >
                      {labels[val]}
                    </button>
                  )
                })}
              </div>
              {(hrConfirmation === 'partially' || hrConfirmation === 'no') && (
                <textarea
                  value={correctionText}
                  onChange={(e) => setCorrectionText(e.target.value)}
                  placeholder="Add context or corrections..."
                  className="w-full mt-3 min-h-[64px] bg-black/20 border border-white/10 rounded-xl p-3 text-[10px] text-white/80 placeholder:text-white/30 focus:outline-none focus:border-[#B58342]/50 resize-none"
                />
              )}
            </div>

          </div>
        )
      
      case 'closed':
        return (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 border border-green-500/20 bg-green-500/5 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-green-400 flex items-center gap-2 mb-3">
              <CheckCircle className="w-4 h-4" /> Case Closed
            </h3>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-white/40 mb-1">Completed Date</p>
                <p className="text-white/80">{new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
              </div>
              <div>
                <p className="text-white/40 mb-1">Assigned Person</p>
                <p className="text-white/80">HR Lead</p>
              </div>
            </div>
          </div>
        )
    }
  }


  // Determine outer container styling based on AI trigger state
  const containerBorderClass = isAiTriggered && !minimized
    ? riskLevel === 'critical'
      ? 'border-t border-red-400/20 shadow-[0_0_20px_rgba(239,68,68,0.05)]'
      : riskLevel === 'high'
        ? 'border-t border-amber-400/20 shadow-[0_0_20px_rgba(251,191,36,0.05)]'
        : 'border-t border-amber-400/10'
    : 'border-t border-white/10'

  return (
    <>
      <div
        id="uploadCard"
        style={{ display: minimized ? 'none' : undefined }}
        className={`w-full bg-[#111111] backdrop-blur-xl ${containerBorderClass} rounded-b-[28px] shadow-2xl relative flex flex-col overflow-hidden transition-all duration-300 max-h-[calc(85vh-90px)]`}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between px-5 pt-4 pb-2 border-b border-white/5 flex-shrink-0">
          <div className="flex gap-6">
            <button
              onClick={goBack}
              disabled={!canGoBack && !onBackToReview}
              className={`flex items-center gap-1.5 text-xs font-semibold transition-colors ${(canGoBack || onBackToReview) ? 'text-white/80 hover:text-white' : 'text-white/20 cursor-not-allowed'}`}
            >
              ← Back
            </button>
            <button
              onClick={goForward}
              disabled={!canGoForward}
              className={`flex items-center gap-1.5 text-xs font-semibold transition-colors ${canGoForward ? 'text-white/80 hover:text-white' : 'text-white/20 cursor-not-allowed'}`}
            >
              Forward →
            </button>
          </div>
          <button
            id="minBtn"
            onClick={() => {
              setMinimized(true)
              if (onMinimizeChange) onMinimizeChange(true)
            }}
            title="Minimize"
            className="w-6 h-6 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-white/50 hover:text-white transition-all"
          >
            <Minus className="w-3 h-3" />
          </button>
        </div>
        <div ref={cardBodyRef} className="flex-1 overflow-y-auto custom-scrollbar p-5 pt-2">
          {renderStateContent()}
        </div>
        {/* Sticky action bar — outside scroll, always visible at bottom */}
        {currentState === 'completed' && (
          <div className="flex-shrink-0 flex gap-2 px-5 py-3 bg-[#111111] border-t border-white/10">
            <button
              onClick={() => setCurrentState('upload_pending')}
              className="flex-1 bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 font-medium text-xs py-3 rounded-xl transition-all"
            >
              ← Back
            </button>
            <button
              onClick={() => onInterviewCompleted()}
              className="flex-1 bg-gradient-to-r from-[#B58342] to-[#d4a05a] hover:brightness-110 text-white font-bold text-xs py-3 rounded-xl transition-all shadow-lg shadow-[#B58342]/20 flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Validate and Finish
            </button>
          </div>
        )}
      </div>
      {minimized && (
         <button
            onClick={() => {
              setMinimized(false)
              if (onMinimizeChange) onMinimizeChange(false)
            }}
            className="w-full bg-[#B58342]/10 hover:bg-[#B58342]/20 border border-[#B58342]/30 text-[#B58342] font-semibold text-sm py-4 rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg"
          >
            <Play className="w-4 h-4" /> Resume Stay Interview
         </button>
      )}
      
      <PremiumSchedulingModal 
        isOpen={isSchedulingModalOpen}
        onClose={() => setIsSchedulingModalOpen(false)}
        employeeName={employeeName}
        onScheduleConfirm={(data) => {
          setScheduledDate(format(data.date, 'MMM d, yyyy'))
          setCurrentState('scheduled')
        }}
      />
    </>
  )
}
