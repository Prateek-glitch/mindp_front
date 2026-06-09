'use client'

import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Calendar as CalendarIcon, Clock, Bell, Globe, X, Check, ChevronRight, MessageSquare, BellRing } from 'lucide-react'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/dist/style.css'
import { format } from 'date-fns'
import { toast } from 'sonner'

interface PremiumSchedulingModalProps {
  isOpen: boolean
  onClose: () => void
  employeeName: string
  onScheduleConfirm: (data: any) => void
}

const REMINDER_OPTIONS = [
  { id: '10_min', label: '10 min before' },
  { id: '30_min', label: '30 min before' },
  { id: '1_hour', label: '1 hour before' },
  { id: '1_day', label: '1 day before' },
]

const TIME_SLOTS = [
  '09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', 
  '12:00 PM', '12:30 PM', '01:00 PM', '01:30 PM', '02:00 PM', '02:30 PM', 
  '03:00 PM', '03:30 PM', '04:00 PM', '04:30 PM', '05:00 PM', '05:30 PM', 
  '06:00 PM', '06:30 PM', '07:00 PM', '07:30 PM', '08:00 PM', '08:30 PM',
  '09:00 PM', '09:30 PM', '10:00 PM', '10:30 PM', '11:00 PM', '11:30 PM', 
  '12:00 AM'
]

export default function PremiumSchedulingModal({ 
  isOpen, 
  onClose, 
  employeeName,
  onScheduleConfirm 
}: PremiumSchedulingModalProps) {
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date())
  const [selectedTime, setSelectedTime] = useState('10:00 AM')
  const [reminder, setReminder] = useState('30_min')
  const [timezone, setTimezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone)
  const [notes, setNotes] = useState('')
  const [notificationsEnabled, setNotificationsEnabled] = useState(true)
  const [step, setStep] = useState<'datetime' | 'details'>('datetime')
  const [mounted, setMounted] = useState(false)

  useEffect(() => { setMounted(true) }, [])

  // Smooth physics
  const springConfig = { type: 'spring' as const, stiffness: 400, damping: 40 }

  useEffect(() => {
    if (isOpen) {
      setStep('datetime')
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => { document.body.style.overflow = 'unset' }
  }, [isOpen])

  const handleConfirm = async () => {
    if (!selectedDate) {
      toast.error('Please select a date')
      return
    }

    if (notificationsEnabled && typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        await Notification.requestPermission()
      }
    }

    const scheduleData = {
      date: selectedDate,
      time: selectedTime,
      reminder,
      timezone,
      notes,
      notificationsEnabled,
      employeeName
    }

    if (typeof window !== 'undefined') {
      const savedSchedules = JSON.parse(localStorage.getItem('mindpex_schedules') || '[]')
      const newSchedule = {
        ...scheduleData,
        id: Math.random().toString(36).substr(2, 9),
        createdAt: new Date().toISOString(),
        status: 'pending'
      }
      savedSchedules.push(newSchedule)
      localStorage.setItem('mindpex_schedules', JSON.stringify(savedSchedules))
    }

    onScheduleConfirm(scheduleData)
    
    toast.success('Intervention scheduled successfully', {
      description: `Stay interview with ${employeeName} set for ${format(selectedDate, 'MMM d')} at ${selectedTime}`,
      duration: 5000,
      className: 'bg-[#111111] border border-white/10 text-white shadow-2xl backdrop-blur-xl',
    })
    
    onClose()
  }

  if (!mounted) return null

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 lg:p-8">
          <style jsx global>{`
            .premium-datepicker {
              display: flex;
              justify-content: center;
              width: 100%;
            }
            .premium-datepicker .rdp {
              --rdp-cell-size: 38px;
              --rdp-accent-color: #3b82f6;
              --rdp-background-color: rgba(59, 130, 246, 0.15);
              margin: 0;
            }
            .premium-datepicker .rdp-day {
              border-radius: 8px;
              transition: all 0.2s ease;
              font-weight: 500;
              color: rgba(255, 255, 255, 0.8);
              font-size: 13px;
            }
            .premium-datepicker .rdp-day:hover:not([disabled]) {
              background-color: rgba(255, 255, 255, 0.08);
              color: white;
            }
            .premium-datepicker .rdp-day_selected:not([disabled]) { 
              background-color: var(--rdp-accent-color);
              color: white;
              font-weight: 600;
            }
            .premium-datepicker .rdp-day_selected:hover:not([disabled]) { 
              background-color: #2563eb;
            }
            .premium-datepicker .rdp-day_today {
              font-weight: bold;
              color: #60a5fa;
            }
            .premium-datepicker .rdp-head_cell {
              color: rgba(255, 255, 255, 0.4);
              font-size: 11px;
              text-transform: uppercase;
              font-weight: 600;
              letter-spacing: 0.05em;
              padding-bottom: 12px;
            }
            .premium-datepicker .rdp-caption {
              padding-bottom: 16px;
              display: flex;
              align-items: center;
              justify-content: space-between;
            }
            .premium-datepicker .rdp-caption_label {
              color: white;
              font-size: 15px;
              font-weight: 600;
            }
            .premium-datepicker .rdp-nav_button {
              color: rgba(255, 255, 255, 0.6);
              border-radius: 8px;
              background: rgba(255, 255, 255, 0.03);
              border: 1px solid transparent;
              transition: all 0.2s;
            }
            .premium-datepicker .rdp-nav_button:hover {
              background: rgba(255, 255, 255, 0.08);
              color: white;
            }
            /* Clean scrollbar */
            .clean-scroll::-webkit-scrollbar {
              width: 4px;
            }
            .clean-scroll::-webkit-scrollbar-track {
              background: transparent;
            }
            .clean-scroll::-webkit-scrollbar-thumb {
              background: rgba(255, 255, 255, 0.1);
              border-radius: 4px;
            }
            .clean-scroll::-webkit-scrollbar-thumb:hover {
              background: rgba(255, 255, 255, 0.2);
            }
          `}</style>
          
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={springConfig}
            className="relative w-full max-w-4xl max-h-[90vh] bg-[#111113] border border-white/10 rounded-[24px] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 sm:px-8 py-5 border-b border-white/5 bg-[#111113]/95 backdrop-blur-xl z-10 sticky top-0 flex-shrink-0">
              <div>
                <h2 className="text-lg font-semibold text-white tracking-tight">Schedule Intervention</h2>
                <p className="text-xs text-white/50 mt-0.5">Select a time to connect with {employeeName}</p>
              </div>
              <button 
                onClick={onClose}
                className="p-2 rounded-full bg-transparent hover:bg-white/5 text-white/50 hover:text-white transition-colors focus:outline-none"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto clean-scroll relative">
              <div className="p-6 sm:p-8">
                {step === 'datetime' ? (
                  <motion.div 
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex flex-col md:flex-row gap-8 lg:gap-10"
                  >
                    {/* LEFT: Calendar Section */}
                    <div className="w-full md:flex-1">
                      <div className="flex items-center gap-2 mb-4">
                        <CalendarIcon className="w-4 h-4 text-blue-400" />
                        <label className="text-[11px] text-white/60 font-semibold tracking-wider uppercase">Select Date</label>
                      </div>
                      <div className="premium-datepicker p-4 sm:p-5 bg-white/[0.02] rounded-[16px] border border-white/[0.04]">
                        <DayPicker
                          mode="single"
                          selected={selectedDate}
                          onSelect={setSelectedDate}
                          fromDate={new Date()}
                        />
                      </div>
                    </div>

                    {/* RIGHT: Time Slot Section */}
                    <div className="w-full md:flex-[1.2]">
                      <div className="flex items-center gap-2 mb-4">
                        <Clock className="w-4 h-4 text-blue-400" />
                        <label className="text-[11px] text-white/60 font-semibold tracking-wider uppercase">Select Time</label>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {TIME_SLOTS.map((time) => (
                          <button
                            key={time}
                            onClick={() => setSelectedTime(time)}
                            className={`py-2.5 px-3 flex items-center justify-center rounded-xl text-[12px] font-medium transition-colors focus:outline-none whitespace-nowrap ${
                              selectedTime === time 
                                ? 'bg-blue-500 text-white shadow-sm' 
                                : 'bg-white/[0.03] text-white/60 hover:bg-white/[0.08] hover:text-white border border-transparent hover:border-white/5'
                            }`}
                          >
                            {time}
                          </button>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div 
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="space-y-6 max-w-3xl mx-auto w-full"
                  >
                    {/* Timezone & Reminders */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <label className="text-[11px] text-white/60 font-semibold tracking-wider uppercase flex items-center gap-2">
                          <Globe className="w-3.5 h-3.5 text-blue-400" /> Timezone
                        </label>
                        <div className="relative">
                          <select 
                            value={timezone}
                            onChange={(e) => setTimezone(e.target.value)}
                            className="w-full bg-white/[0.02] hover:bg-white/[0.04] border border-white/5 rounded-xl px-4 py-3 text-sm text-white/90 focus:outline-none focus:border-blue-500/50 transition-all appearance-none cursor-pointer"
                          >
                            <option value={timezone} className="bg-[#111]">{timezone}</option>
                            <option value="UTC" className="bg-[#111]">UTC</option>
                            <option value="America/New_York" className="bg-[#111]">Eastern Time</option>
                            <option value="Europe/London" className="bg-[#111]">London</option>
                            <option value="Asia/Tokyo" className="bg-[#111]">Tokyo</option>
                          </select>
                          <ChevronRight className="w-4 h-4 text-white/30 absolute right-4 top-1/2 -translate-y-1/2 rotate-90 pointer-events-none" />
                        </div>
                      </div>

                      <div className="space-y-3">
                        <label className="text-[11px] text-white/60 font-semibold tracking-wider uppercase flex items-center gap-2">
                          <Bell className="w-3.5 h-3.5 text-blue-400" /> Reminder
                        </label>
                        <div className="relative">
                          <select 
                            value={reminder}
                            onChange={(e) => setReminder(e.target.value)}
                            className="w-full bg-white/[0.02] hover:bg-white/[0.04] border border-white/5 rounded-xl px-4 py-3 text-sm text-white/90 focus:outline-none focus:border-blue-500/50 transition-all appearance-none cursor-pointer"
                          >
                            {REMINDER_OPTIONS.map(opt => (
                              <option key={opt.id} value={opt.id} className="bg-[#111]">{opt.label}</option>
                            ))}
                          </select>
                          <ChevronRight className="w-4 h-4 text-white/30 absolute right-4 top-1/2 -translate-y-1/2 rotate-90 pointer-events-none" />
                        </div>
                      </div>
                    </div>

                    {/* Notes */}
                    <div className="space-y-3">
                      <label className="text-[11px] text-white/60 font-semibold tracking-wider uppercase flex items-center gap-2">
                        <MessageSquare className="w-3.5 h-3.5 text-blue-400" /> Optional Notes
                      </label>
                      <textarea 
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Add specific points to cover or context for the interview..."
                        className="w-full h-24 bg-white/[0.02] hover:bg-white/[0.04] border border-white/5 rounded-xl p-4 text-sm text-white/90 placeholder:text-white/30 focus:outline-none focus:border-blue-500/50 transition-all resize-none"
                      />
                    </div>

                    {/* Notifications Toggle */}
                    <div className="flex items-center justify-between p-4 bg-white/[0.02] border border-white/5 rounded-xl hover:bg-white/[0.04] transition-colors cursor-pointer" onClick={() => setNotificationsEnabled(!notificationsEnabled)}>
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg transition-colors ${notificationsEnabled ? 'bg-blue-500/20 text-blue-400' : 'bg-white/5 text-white/40'}`}>
                          <BellRing className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-white">Enable Notifications</p>
                          <p className="text-xs text-white/40 mt-0.5">Get alerted across your connected devices</p>
                        </div>
                      </div>
                      <div
                        className={`w-10 h-5 rounded-full p-1 transition-colors relative flex items-center ${notificationsEnabled ? 'bg-blue-500' : 'bg-white/10'}`}
                      >
                        <motion.div 
                          animate={{ x: notificationsEnabled ? 20 : 0 }}
                          className="w-3 h-3 bg-white rounded-full shadow-sm"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>
            </div>

            {/* Footer Action (Sticky) */}
            <div className="px-6 py-5 border-t border-white/5 bg-[#111113]/95 backdrop-blur-xl flex-shrink-0 z-10 sticky bottom-0">
              {step === 'datetime' ? (
                <div className="flex justify-end">
                  <button
                    onClick={() => setStep('details')}
                    className="bg-white text-black text-sm font-medium py-2.5 px-6 rounded-xl hover:bg-white/90 active:scale-[0.98] transition-all flex items-center gap-2"
                  >
                    Continue <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex justify-between items-center">
                  <button
                    onClick={() => setStep('datetime')}
                    className="text-white/60 hover:text-white text-sm font-medium py-2.5 px-4 rounded-xl transition-colors"
                  >
                    Back
                  </button>
                  <button
                    onClick={handleConfirm}
                    className="bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium py-2.5 px-6 rounded-xl active:scale-[0.98] transition-all flex items-center gap-2 shadow-sm"
                  >
                    Confirm <Check className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  )
}
