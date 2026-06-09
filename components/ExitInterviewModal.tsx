'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { X, Search, Upload, FileText, CheckCircle2, AlertCircle, ArrowRight, BrainCircuit, BarChart3, Clock, DollarSign, Target, Anchor, Mic, Pause, Square, Play } from 'lucide-react'

export type ExitIntakeState = 'input' | 'processing' | 'output'
export type InputMethod = 'upload' | 'form'

interface EmployeeOption {
  id: string
  name: string
  role: string
  department: string
  tenure: string
  lastDay: string
}

const mockEmployees: EmployeeOption[] = [
  { id: 'E1', name: 'Sarah Jenkins', role: 'Senior Developer', department: 'Engineering', tenure: '3 years, 2 months', lastDay: 'Oct 15, 2026' },
  { id: 'E2', name: 'Marcus Chen', role: 'Product Manager', department: 'Product', tenure: '1 year, 8 months', lastDay: 'Nov 02, 2026' },
]

interface ExitInterviewModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (data: any) => void
}

export default function ExitInterviewModal({ isOpen, onClose, onSave }: ExitInterviewModalProps) {
  const [step, setStep] = useState<ExitIntakeState>('input')
  const [inputMethod, setInputMethod] = useState<InputMethod>('upload')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeOption | null>(null)
  const [showDropdown, setShowDropdown] = useState(false)
  
  // Option A State
  const [notes, setNotes] = useState('')
  const [fileError, setFileError] = useState(false)
  
  // Option B State
  const [primaryReason, setPrimaryReason] = useState('')
  const [secondaryReasons, setSecondaryReasons] = useState<string[]>([])
  const [noticeBehavior, setNoticeBehavior] = useState('Neutral')

  // Recording state
  type RecordingState = 'idle' | 'recording' | 'paused' | 'stopped'
  const [recordingState, setRecordingState] = useState<RecordingState>('idle')
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [micError, setMicError] = useState(false)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  // File upload state
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [dragActive, setDragActive] = useState(false)

  const formatRecTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0')
    const s = (secs % 60).toString().padStart(2, '0')
    return `${m}:${s}`
  }

  // File upload handlers
  const handleUploadAreaClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      const file = files[0]
      const allowedTypes = ['.pdf', '.docx', '.txt', '.mp3', '.wav']
      const fileExtension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase()
      
      if (allowedTypes.includes(fileExtension)) {
        setNotes(file.name)
        setFileError(false)
      } else {
        setFileError(true)
        alert('Invalid file type. Accepted: pdf, docx, txt, mp3, wav')
      }
    }
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(true)
  }

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    
    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      const file = files[0]
      const allowedTypes = ['.pdf', '.docx', '.txt', '.mp3', '.wav']
      const fileExtension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase()
      
      if (allowedTypes.includes(fileExtension)) {
        setNotes(file.name)
        setFileError(false)
      } else {
        setFileError(true)
        alert('Invalid file type. Accepted: pdf, docx, txt, mp3, wav')
      }
    }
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

  // Reset modal state on open
  useEffect(() => {
    if (isOpen) {
      setStep('input')
      setInputMethod('upload')
      setSelectedEmployee(null)
      setSearchQuery('')
      setNotes('')
      setPrimaryReason('')
      setSecondaryReasons([])
      setFileError(false)
      // Reset recording
      if (timerRef.current) clearInterval(timerRef.current)
      if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null }
      setRecordingState('idle')
      setRecordingSeconds(0)
      setMicError(false)
      chunksRef.current = []
    }
  }, [isOpen])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop())
    }
  }, [])

  // Remove external/page scrollbar while modal is open
  const [portalTarget, setPortalTarget] = useState<Element | null>(null)
  useEffect(() => { setPortalTarget(document.body) }, [])
  useEffect(() => {
    if (!isOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleSubmit = () => {
    if (!selectedEmployee) {
      alert("Please select an employee.")
      return
    }
    if (inputMethod === 'upload' && !notes.trim()) {
      setFileError(true)
      return
    }
    if (inputMethod === 'form' && !primaryReason) {
      alert("Primary reason is required.")
      return
    }
    
    setFileError(false)
    setStep('processing')
    
    setTimeout(() => {
      setStep('output')
    }, 2500)
  }

  const handleSave = () => {
    // Generate mock structural output for parent
    onSave({
      id: `EXIT-${Math.floor(Math.random() * 90000) + 10000}`,
      employeeId: selectedEmployee?.id || 'EMP-0000',
      employeeName: selectedEmployee?.name || 'Unknown',
      role: selectedEmployee?.role || 'Unknown Role',
      rootCause: 'Manager relationship breakdown',
      secondarySignals: ['Growth stagnation', 'Compensation dissatisfaction'],
      patternMatch: 'Seen in 23% of exits in this team',
      missedSignal: 'Yes',
      financialImpact: 620000,
      keyInsight: 'Delayed promotion discussions contributed significantly to attrition',
      generatedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      confidence: 'High'
    })
  }

  const filteredEmployees = mockEmployees.filter(e => e.name.toLowerCase().includes(searchQuery.toLowerCase()))

  const renderInputFlow = () => (
    <div className="animate-in fade-in duration-300 flex flex-col h-[70vh] max-h-[700px]">
      <div className="flex-1 overflow-y-auto pr-2 space-y-6 pb-6 custom-scrollbar">
        
        {/* Section 1 - Employee ID */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-white/50 uppercase tracking-widest">Section 1: Employee Identification</h3>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
            <input 
              type="text" 
              placeholder="Search Employee Name..." 
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setShowDropdown(true)
                if (!e.target.value) setSelectedEmployee(null)
              }}
              className="w-full bg-[#1c1c1e] border border-white/10 rounded-xl py-3 pl-10 pr-4 text-sm text-white focus:outline-none focus:border-[#B58342]/50 transition-colors"
            />
            {showDropdown && searchQuery && !selectedEmployee && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-[#1c1c1e] border border-white/10 rounded-xl overflow-hidden shadow-2xl z-20">
                {filteredEmployees.length > 0 ? filteredEmployees.map(emp => (
                  <button 
                    key={emp.id}
                    onClick={() => {
                      setSelectedEmployee(emp)
                      setSearchQuery(emp.name)
                      setShowDropdown(false)
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-white/5 transition-colors border-b border-white/5 last:border-0 flex justify-between items-center"
                  >
                    <span className="text-sm text-white/90">{emp.name}</span>
                    <span className="text-xs text-white/40">{emp.role}</span>
                  </button>
                )) : (
                  <div className="px-4 py-3 text-sm text-white/40 text-center">No matches found</div>
                )}
              </div>
            )}
          </div>

          {selectedEmployee && (
            <div className="bg-white/5 border border-white/10 rounded-xl p-4 grid grid-cols-2 gap-4">
               <div>
                  <p className="text-[10px] uppercase text-white/40 mb-1 tracking-wider">Role</p>
                  <p className="text-sm font-medium text-white/90">{selectedEmployee.role}</p>
               </div>
               <div>
                  <p className="text-[10px] uppercase text-white/40 mb-1 tracking-wider">Department</p>
                  <p className="text-sm font-medium text-white/90">{selectedEmployee.department}</p>
               </div>
               <div>
                  <p className="text-[10px] uppercase text-white/40 mb-1 tracking-wider">Tenure</p>
                  <p className="text-sm font-medium text-white/90">{selectedEmployee.tenure}</p>
               </div>
               <div>
                  <p className="text-[10px] uppercase text-white/40 mb-1 tracking-wider">Last Working Day</p>
                  <p className="text-sm font-medium text-white/90">{selectedEmployee.lastDay}</p>
               </div>
            </div>
          )}
        </div>

        {/* Section 2 - Input Method */}
        <div className="space-y-4">
           <h3 className="text-xs font-semibold text-white/50 uppercase tracking-widest border-t border-white/10 pt-6">Section 2: Input Method</h3>
           <div className="flex gap-2 p-1 bg-white/5 rounded-xl border border-white/10">
              <button 
                onClick={() => setInputMethod('upload')}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-medium transition-all ${inputMethod === 'upload' ? 'bg-[#c99852] text-white shadow-lg' : 'text-white/60 hover:text-white hover:bg-white/5'}`}
              >
                <Upload className="w-4 h-4" /> Upload Data
              </button>
              <button 
                onClick={() => setInputMethod('form')}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-medium transition-all ${inputMethod === 'form' ? 'bg-[#c99852] text-white shadow-lg' : 'text-white/60 hover:text-white hover:bg-white/5'}`}
              >
                <FileText className="w-4 h-4" /> Structured Form
              </button>
           </div>
        </div>

        {/* Option Content */}
        {inputMethod === 'upload' ? (
          <div className="space-y-4 animate-in fade-in duration-300">
            {/* FILE UPLOAD AREA - FIXED WITH INPUT AND DRAG-DROP */}
            <div
              onClick={handleUploadAreaClick}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`bg-white/5 border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                dragActive 
                  ? 'border-[#B58342] bg-[#B58342]/10' 
                  : 'border-white/20 hover:border-[#B58342]/40 hover:bg-[#B58342]/5'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileInputChange}
                accept=".pdf,.docx,.txt,.mp3,.wav"
                style={{ display: 'none' }}
              />
              <Upload className="w-6 h-6 text-[#B58342] mb-3" />
              <p className="text-sm font-semibold text-white/80">Upload File</p>
              <p className="text-xs text-white/40 mt-1">Accepted: .pdf, .docx, .txt, .mp3, .wav</p>
            </div>

            {/* Recording panel */}
            {micError && (
              <div className="p-2.5 bg-red-500/10 border border-red-500/20 rounded-lg text-[10px] text-red-400">
                Microphone access denied. You can still paste notes manually below.
              </div>
            )}
            {recordingState === 'idle' ? (
              <button
                onClick={startRecording}
                className="w-full flex items-center justify-center gap-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 font-medium text-xs py-3 rounded-xl transition-all"
              >
                <Mic className="w-3.5 h-3.5" /> Start Recording
              </button>
            ) : (
              <div className="bg-black/30 border border-white/10 rounded-xl p-4 animate-in fade-in duration-300">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-semibold text-white/80">Recording Exit Interview</p>
                  {recordingState !== 'stopped' && (
                    <div className="flex items-center gap-1.5">
                      <div className={`w-2 h-2 rounded-full ${recordingState === 'recording' ? 'bg-red-500 animate-pulse' : 'bg-amber-400'}`} />
                      <span className="text-[10px] text-white/60 tabular-nums">{formatRecTime(recordingSeconds)}</span>
                    </div>
                  )}
                </div>
                {recordingState !== 'stopped' ? (
                  <div className="flex gap-2">
                    {recordingState === 'recording' ? (
                      <button onClick={pauseRecording} className="flex-1 flex items-center justify-center gap-1.5 bg-white/10 hover:bg-white/15 border border-white/20 text-white/80 text-xs font-medium py-2 rounded-lg transition-all">
                        <Pause className="w-3.5 h-3.5" /> Pause
                      </button>
                    ) : (
                      <button onClick={resumeRecording} className="flex-1 flex items-center justify-center gap-1.5 bg-white/10 hover:bg-white/15 border border-white/20 text-white/80 text-xs font-medium py-2 rounded-lg transition-all">
                        <Play className="w-3.5 h-3.5" /> Resume
                      </button>
                    )}
                    <button onClick={stopRecording} className="flex-1 flex items-center justify-center gap-1.5 bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-red-400 text-xs font-medium py-2 rounded-lg transition-all">
                      <Square className="w-3.5 h-3.5" /> Stop
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 mb-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
                      <p className="text-[11px] text-green-400 font-medium">Recording saved ({formatRecTime(recordingSeconds)})</p>
                    </div>
                    <button
                      onClick={() => { chunksRef.current = []; setRecordingState('idle'); setStep('processing'); setTimeout(() => setStep('output'), 2500) }}
                      className="w-full bg-blue-500/80 hover:bg-blue-500 text-white font-medium text-xs py-2.5 rounded-lg transition-all"
                    >
                      Upload &amp; Analyze
                    </button>
                    <button onClick={discardRecording} className="w-full bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 font-medium text-xs py-2 rounded-lg transition-all">
                      Discard
                    </button>
                  </div>
                )}
              </div>
            )}
            
            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-white/10" />
              <span className="text-[10px] text-white/40 uppercase font-medium tracking-widest">OR Paste Notes</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>

            <textarea 
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value)
                if (e.target.value.trim()) setFileError(false)
              }}
              placeholder="Paste exit interview notes, reasons for leaving, and key statements..."
              className={`w-full h-32 bg-[#1c1c1e] border ${fileError ? 'border-red-500/50' : 'border-white/10'} rounded-xl p-4 text-sm text-white/90 placeholder:text-white/30 focus:outline-none focus:border-[#B58342]/50 transition-colors resize-none`}
            />
            {fileError && <p className="text-red-400 text-xs flex items-center gap-1.5"><AlertCircle className="w-3.5 h-3.5" /> Please upload a file or paste notes</p>}

            <div className="bg-[#B58342]/10 border border-[#B58342]/20 rounded-xl p-4">
              <p className="text-xs text-[#B58342] font-semibold mb-2 flex items-center gap-1.5"><Target className="w-3.5 h-3.5" /> Data Quality Hint</p>
              <p className="text-[11px] text-[#B58342]/80 mb-2">Better insights if you include:</p>
              <ul className="text-[11px] text-white/60 space-y-1 list-disc pl-4">
                <li>Why they are explicitly leaving</li>
                <li>Specific incidents discussed</li>
                <li>Direct quotes</li>
              </ul>
            </div>
          </div>
        ) : (
          <div className="space-y-4 animate-in fade-in duration-300">
            <div>
               <label className="block text-xs text-white/60 font-medium mb-1.5">Primary Reason *</label>
               <select 
                 value={primaryReason}
                 onChange={(e) => setPrimaryReason(e.target.value)}
                 className="w-full bg-[#1c1c1e] border border-white/10 rounded-xl px-4 py-3 text-sm text-white/90 focus:outline-none focus:border-[#B58342]/50 transition-colors appearance-none"
               >
                 <option value="" disabled>Select dominant reason</option>
                 <option value="Growth stagnation">Growth stagnation</option>
                 <option value="Manager issues">Manager issues</option>
                 <option value="Compensation">Compensation</option>
                 <option value="Workload / burnout">Workload / burnout</option>
                 <option value="Role mismatch">Role mismatch</option>
                 <option value="Culture">Culture</option>
                 <option value="Other">Other</option>
               </select>
            </div>
            
            <div>
               <label className="block text-xs text-white/60 font-medium mb-1.5">Notice Period Behavior</label>
               <div className="flex gap-2">
                 {['Engaged', 'Neutral', 'Disengaged'].map(beh => (
                    <button 
                      key={beh}
                      onClick={() => setNoticeBehavior(beh)}
                      className={`flex-1 py-2.5 rounded-lg border text-xs font-medium transition-colors ${noticeBehavior === beh ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' : 'bg-[#1c1c1e] border-white/10 text-white/50 hover:bg-white/5'}`}
                    >
                      {beh}
                    </button>
                 ))}
               </div>
            </div>

            <div>
               <label className="block text-xs text-white/60 font-medium mb-1.5">Additional Context</label>
               <textarea 
                  placeholder="Additional context from the exit interview..."
                  className="w-full h-24 bg-[#1c1c1e] border border-white/10 rounded-xl p-4 text-sm text-white/90 placeholder:text-white/30 focus:outline-none focus:border-[#B58342]/50 transition-colors resize-none"
               />
            </div>
          </div>
        )}
      </div>

      <div className="pt-4 mt-auto border-t border-white/10">
        <button 
          onClick={handleSubmit}
          className="w-full bg-[#B58342] hover:bg-[#d4a05a] text-white font-medium text-sm py-3.5 rounded-xl transition-all shadow-lg flex items-center justify-center gap-2"
        >
           {inputMethod === 'upload' ? 'Submit & Analyze' : 'Submit'} <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  )

  const renderProcessing = () => (
    <div className="animate-in fade-in fill-mode-forwards duration-500 flex flex-col items-center justify-center h-[50vh]">
      <div className="relative w-16 h-16 mb-6">
        <div className="absolute inset-0 border-4 border-white/10 rounded-full"></div>
        <div className="absolute inset-0 border-4 border-[#B58342] rounded-full border-t-transparent animate-spin"></div>
        <BrainCircuit className="absolute inset-0 m-auto w-6 h-6 text-[#B58342] animate-pulse" />
      </div>
      <div className="space-y-2 text-center">
        <p className="text-lg text-white/90 font-semibold animate-pulse">Analyzing exit interview...</p>
        <p className="text-sm text-white/50">Extracting signals & mapping patterns</p>
      </div>
    </div>
  )

  const renderOutputFlow = () => (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 h-[70vh] max-h-[700px] flex flex-col">
       <div className="flex-1 overflow-y-auto pr-2 space-y-6 pb-6 custom-scrollbar">
          
          <div className="flex items-center gap-3 pb-5 border-b border-white/10">
             <div className="w-10 h-10 rounded-full bg-green-500/10 flex items-center justify-center border border-green-500/20">
               <CheckCircle2 className="w-5 h-5 text-green-400" />
             </div>
             <div>
               <h2 className="text-lg font-bold text-white/90 tracking-tight">Exit Interview Processed</h2>
               <p className="text-xs text-white/50 mt-0.5">Insights generated for {selectedEmployee?.name}</p>
             </div>
          </div>

          <div className="bg-white/5 border border-white/10 rounded-2xl p-5 mb-4 relative overflow-hidden">
             <div className="absolute top-0 right-0 w-32 h-32 bg-[#B58342]/10 blur-[50px] rounded-full -mr-16 -mt-16 pointer-events-none"></div>
             
             <p className="text-[10px] uppercase text-[#B58342] tracking-widest font-bold mb-2">Section 1: Root Cause</p>
             <p className="text-base text-white/90 font-semibold mb-1">Manager relationship breakdown</p>
             <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#B58342]/20 text-[#B58342] text-[10px] font-bold border border-[#B58342]/30">High confidence</span>
          </div>

          <div className="grid grid-cols-2 gap-4">
             <div className="bg-[#1c1c1e] border border-white/10 rounded-xl p-4">
               <p className="text-[10px] uppercase text-white/40 tracking-widest font-bold mb-3 flex items-center gap-1.5"><BarChart3 className="w-3 h-3" /> Secondary Signals</p>
               <ul className="space-y-2 text-xs text-white/70">
                 <li className="flex items-start gap-2"><div className="w-1 h-1 rounded-full bg-[#B58342] mt-1.5 flex-shrink-0" /> Growth stagnation</li>
                 <li className="flex items-start gap-2"><div className="w-1 h-1 rounded-full bg-[#B58342] mt-1.5 flex-shrink-0" /> Compensation dissatisfaction</li>
               </ul>
             </div>

             <div className="space-y-4">
                <div className="bg-[#1c1c1e] border border-white/10 rounded-xl p-4">
                   <p className="text-[10px] uppercase text-white/40 tracking-widest font-bold mb-1.5 flex items-center gap-1.5"><Anchor className="w-3 h-3" /> Pattern Match</p>
                   <p className="text-sm font-medium text-amber-500/90">Seen in 23% of exits in this team</p>
                </div>
                <div className="bg-[#1c1c1e] border border-white/10 rounded-xl p-4">
                   <p className="text-[10px] uppercase text-white/40 tracking-widest font-bold mb-1.5 flex items-center gap-1.5"><Clock className="w-3 h-3" /> Missed Signal</p>
                   <p className="text-sm font-medium text-white/80">Was this predicted earlier? <span className="text-amber-400 ml-1 font-semibold">Yes</span></p>
                </div>
             </div>
          </div>

          <div className="bg-[#1c1c1e] border border-red-500/10 rounded-xl p-4 relative overflow-hidden">
             <div className="absolute right-0 bottom-0 p-4 opacity-5"><DollarSign className="w-12 h-12" /></div>
             <p className="text-[10px] uppercase text-red-400/70 tracking-widest font-bold mb-1.5">Section 5: Financial Impact</p>
             <p className="text-2xl font-bold bg-gradient-to-r from-red-400 to-amber-500 bg-clip-text text-transparent">₹6.2 L</p>
             <p className="text-[10px] text-white/40 mt-1 uppercase tracking-wider">Includes hiring, productivity loss, ramp-up</p>
          </div>

          <div className="bg-blue-500/5 border border-blue-500/10 rounded-xl p-4 border-l-2 border-l-blue-500">
             <p className="text-[10px] uppercase text-blue-400/80 tracking-widest font-bold mb-2 flex items-center gap-1.5">Key Insight</p>
             <p className="text-sm text-white/90 font-medium leading-relaxed">Delayed promotion discussions contributed significantly to attrition.</p>
          </div>

       </div>

       <div className="pt-4 mt-auto border-t border-white/10">
          <button 
            onClick={handleSave}
            className="w-full bg-[#B58342] hover:bg-[#d4a05a] text-white font-medium text-sm py-3.5 rounded-xl transition-all shadow-lg flex items-center justify-center gap-2"
          >
             Save & Add to Intelligence
          </button>
       </div>
    </div>
  )

  if (!portalTarget) return null

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-[#000000]/80 backdrop-blur-sm transition-opacity" onClick={onClose}></div>
      
      <div className="relative w-full max-w-[600px] bg-[#0a0a0b] border border-white/10 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <h2 className="text-lg font-bold text-white tracking-tight">Add Exit Interview</h2>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/60 hover:text-white transition-colors border border-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6">
           {step === 'input' && renderInputFlow()}
           {step === 'processing' && renderProcessing()}
           {step === 'output' && renderOutputFlow()}
        </div>
      </div>
    </div>,
    portalTarget
  )
}
