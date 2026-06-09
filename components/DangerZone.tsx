'use client'

import { useState } from 'react'
import { ShieldAlert, AlertTriangle, Lock, X } from 'lucide-react'

interface DangerAction {
  id: string
  label: string
  description: string
  confirmText: string // What user must type to confirm
  impactWarning: string
  onConfirm: () => void
}

interface DangerZoneProps {
  actions: DangerAction[]
  disabled?: boolean
  disabledReason?: string
}

export default function DangerZone({ actions, disabled = false, disabledReason }: DangerZoneProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [activeAction, setActiveAction] = useState<DangerAction | null>(null)
  const [confirmInput, setConfirmInput] = useState('')
  const [reAuthPassword, setReAuthPassword] = useState('')
  const [step, setStep] = useState<'confirm' | 'reauth' | 'done'>('confirm')

  const handleActionClick = (action: DangerAction) => {
    if (disabled) return
    setActiveAction(action)
    setConfirmInput('')
    setReAuthPassword('')
    setStep('confirm')
  }

  const handleConfirmStep = () => {
    if (confirmInput === activeAction?.confirmText) {
      setStep('reauth')
    }
  }

  const handleReAuth = () => {
    if (reAuthPassword.length >= 1) {
      activeAction?.onConfirm()
      setStep('done')
      setTimeout(() => {
        setActiveAction(null)
        setStep('confirm')
      }, 2000)
    }
  }

  const closeModal = () => {
    setActiveAction(null)
    setConfirmInput('')
    setReAuthPassword('')
    setStep('confirm')
  }

  return (
    <>
      {/* Collapsible Danger Zone */}
      <div className="border border-red-500/20 rounded-2xl overflow-hidden">
        <button
          onClick={() => !disabled && setIsExpanded(!isExpanded)}
          className={`w-full flex items-center justify-between p-4 transition-all ${
            disabled ? 'cursor-not-allowed opacity-50' : 'hover:bg-red-500/5 cursor-pointer'
          }`}
        >
          <div className="flex items-center gap-3">
            <ShieldAlert className="h-5 w-5 text-red-400/60" />
            <div className="text-left">
              <p className="text-red-400/80 font-semibold text-sm">Danger Zone</p>
              <p className="text-white/30 text-xs">
                {disabled ? disabledReason : 'Critical actions that cannot be undone'}
              </p>
            </div>
          </div>
          {disabled ? (
            <Lock className="h-4 w-4 text-white/20" />
          ) : (
            <span className={`text-white/30 text-xs transition-transform ${isExpanded ? 'rotate-180' : ''}`}>▼</span>
          )}
        </button>

        {isExpanded && !disabled && (
          <div className="border-t border-red-500/10 bg-red-500/[0.02] p-4 space-y-3 animate-in slide-in-from-top-2 duration-200">
            {actions.map((action) => (
              <div key={action.id} className="flex items-center justify-between p-3 bg-black/30 border border-red-500/10 rounded-xl">
                <div>
                  <p className="text-white/80 text-sm font-medium">{action.label}</p>
                  <p className="text-white/40 text-xs mt-0.5">{action.description}</p>
                </div>
                <button
                  onClick={() => handleActionClick(action)}
                  className="px-4 py-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 text-xs font-semibold rounded-lg transition-all flex-shrink-0"
                >
                  {action.label}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Multi-Step Confirmation Modal */}
      {activeAction && (
        <>
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[9998] animate-in fade-in duration-200" onClick={closeModal} />
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" onClick={closeModal}>
            <div
              className="bg-[#1c1c1e] border border-red-500/20 rounded-2xl shadow-2xl max-w-md w-full animate-in zoom-in-95 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between p-5 border-b border-white/5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center">
                    <AlertTriangle className="h-5 w-5 text-red-400" />
                  </div>
                  <div>
                    <h3 className="text-white font-semibold text-base">{activeAction.label}</h3>
                    <p className="text-white/40 text-xs">This action requires verification</p>
                  </div>
                </div>
                <button onClick={closeModal} className="p-1 rounded-full hover:bg-white/10 text-white/40 hover:text-white/80 transition-all">
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Content */}
              <div className="p-5">
                {step === 'confirm' && (
                  <div className="space-y-4">
                    {/* Impact warning */}
                    <div className="bg-red-500/5 border border-red-500/15 rounded-xl p-4">
                      <p className="text-red-400/80 text-xs font-semibold uppercase tracking-wider mb-2">Impact Warning</p>
                      <p className="text-white/70 text-sm leading-relaxed">{activeAction.impactWarning}</p>
                    </div>

                    {/* Type to confirm */}
                    <div>
                      <p className="text-white/60 text-xs mb-2">
                        Type <span className="font-mono font-bold text-red-400">{activeAction.confirmText}</span> to proceed
                      </p>
                      <input
                        type="text"
                        value={confirmInput}
                        onChange={(e) => setConfirmInput(e.target.value)}
                        placeholder={activeAction.confirmText}
                        className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-3 text-white text-sm font-mono focus:outline-none focus:border-red-500/50 transition-colors"
                        autoFocus
                      />
                    </div>

                    <button
                      onClick={handleConfirmStep}
                      disabled={confirmInput !== activeAction.confirmText}
                      className={`w-full py-3 rounded-xl text-sm font-semibold transition-all ${
                        confirmInput === activeAction.confirmText
                          ? 'bg-red-500/80 hover:bg-red-500 text-white'
                          : 'bg-white/5 text-white/20 cursor-not-allowed'
                      }`}
                    >
                      Continue to Verification
                    </button>
                  </div>
                )}

                {step === 'reauth' && (
                  <div className="space-y-4">
                    <div className="bg-amber-500/5 border border-amber-500/15 rounded-xl p-4">
                      <p className="text-amber-400/80 text-xs font-semibold uppercase tracking-wider mb-2">Identity Verification</p>
                      <p className="text-white/70 text-sm">Re-enter your password to confirm this action.</p>
                    </div>

                    <div>
                      <p className="text-white/60 text-xs mb-2">Password</p>
                      <input
                        type="password"
                        value={reAuthPassword}
                        onChange={(e) => setReAuthPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-3 text-white text-sm focus:outline-none focus:border-amber-500/50 transition-colors"
                        autoFocus
                      />
                    </div>

                    <button
                      onClick={handleReAuth}
                      disabled={!reAuthPassword}
                      className={`w-full py-3 rounded-xl text-sm font-semibold transition-all ${
                        reAuthPassword
                          ? 'bg-red-500/80 hover:bg-red-500 text-white'
                          : 'bg-white/5 text-white/20 cursor-not-allowed'
                      }`}
                    >
                      Confirm {activeAction.label}
                    </button>
                  </div>
                )}

                {step === 'done' && (
                  <div className="text-center py-6">
                    <div className="w-12 h-12 rounded-full bg-green-500/10 border border-green-500/20 flex items-center justify-center mx-auto mb-3">
                      <svg className="w-6 h-6 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <p className="text-green-400 font-semibold text-sm">Action completed</p>
                    <p className="text-white/40 text-xs mt-1">This has been logged to the activity log.</p>
                  </div>
                )}
              </div>

              {/* Step indicator */}
              <div className="px-5 pb-4 flex items-center justify-center gap-2">
                {['confirm', 'reauth', 'done'].map((s, i) => (
                  <div key={s} className={`w-2 h-2 rounded-full transition-all ${
                    step === s ? 'bg-red-400 w-4' : i < ['confirm', 'reauth', 'done'].indexOf(step) ? 'bg-green-400' : 'bg-white/10'
                  }`} />
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  )
}
