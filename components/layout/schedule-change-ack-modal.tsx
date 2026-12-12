'use client'

import React, { useMemo, useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  CalendarClock,
  CheckCircle2,
  ArrowRight,
  Trash2,
  Clock,
  MapPin,
  Calendar,
  UserCheck,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react'
import { useIncidentState, LabNotificationRecord } from '@/hooks/use-incident-state'
import { Button } from '@/components/ui/button'

interface SlotSnapshot {
  subject?: string
  batch?: string
  lab?: string
  day?: string
  slot?: string
  time?: string
  date?: string
}

function cleanPeriodLabel(raw?: string): string {
  if (!raw) return ''
  return raw.replace(/\bPeriod\s+[pt](\d+)/gi, 'Period $1').replace(/^[pt](\d+)$/i, 'Period $1')
}

function buildConciseSummary(
  isDeleted: boolean,
  before: SlotSnapshot | null,
  after: SlotSnapshot | null,
  fallbackMessage: string
): string {
  if (!before) return fallbackMessage

  const bDay = before.day || 'Scheduled Day'
  const bDate = before.date ? ` (${before.date})` : ''
  const bTime = cleanPeriodLabel(before.time || before.slot || 'Assigned Period')
  const bLab = before.lab || ''

  if (isDeleted) {
    return `Removed from ${bDay}${bDate}, ${bTime}${bLab ? ` in ${bLab}` : ''}.`
  }

  if (!after) return fallbackMessage

  const aDay = after.day || bDay
  const aDate = after.date ? ` (${after.date})` : ''
  const aTime = cleanPeriodLabel(after.time || after.slot || 'Assigned Period')
  const aLab = after.lab || bLab

  const sameDay = bDay.toLowerCase() === aDay.toLowerCase() && bDate === aDate
  const sameLab = bLab.toLowerCase() === aLab.toLowerCase()

  if (sameDay && sameLab) {
    return `Moved on ${aDay}${aDate}${aLab ? ` in ${aLab}` : ''} from ${bTime} to ${aTime}.`
  }
  if (!sameDay && sameLab) {
    return `Moved${aLab ? ` in ${aLab}` : ''} from ${bDay}${bDate}, ${bTime} to ${aDay}${aDate}, ${aTime}.`
  }
  return `Moved from ${bDay}${bDate}, ${bTime}${bLab ? ` (${bLab})` : ''} to ${aDay}${aDate}, ${aTime}${aLab ? ` (${aLab})` : ''}.`
}

export default function ScheduleChangeAckModal({
  currentUserId,
  currentUserRole,
}: {
  currentUserId?: string | null
  currentUserRole?: string | null
}) {
  const router = useRouter()
  const { notifications, acknowledgeNotif, refreshIncidents } = useIncidentState()
  const [submittingId, setSubmittingId] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
    const onSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'NOTIFICATION_ACKED') {
        refreshIncidents()
      }
    }
    navigator.serviceWorker.addEventListener('message', onSwMessage)
    return () => navigator.serviceWorker.removeEventListener('message', onSwMessage)
  }, [refreshIncidents])

  const pendingAlerts = useMemo(() => {
    return notifications
      .filter((n) => {
        if (!n.requires_ack || n.acknowledged_at) return false
        const cat = n.category || n.metadata?.category || ''
        const isScheduleAlert = cat === 'schedule_deleted' || cat === 'schedule_rescheduled'
        if (!isScheduleAlert) return false
        if (currentUserId && n.target_user_id) {
          return n.target_user_id === currentUserId
        }
        return currentUserRole === 'teacher'
      })
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
  }, [notifications, currentUserId, currentUserRole])

  const current: LabNotificationRecord | undefined = pendingAlerts[0]

  if (!current) return null

  const cat = current.category || current.metadata?.category || 'schedule_rescheduled'
  const isDeleted = cat === 'schedule_deleted'
  const meta = current.metadata || {}
  const before: SlotSnapshot | null = meta.before || null
  const after: SlotSnapshot | null = meta.after || null
  const actorName = meta.actor_name || 'Administration'
  const actorRole = meta.actor_role || 'System Admin'
  const reason = typeof meta.reason === 'string' && meta.reason.trim() ? meta.reason.trim() : null
  const scheduleId = meta.schedule_id || null

  const cleanTitle =
    before?.subject
      ? `${before.subject}${before.batch ? ` ? ${before.batch}` : ''}`
      : current.title.replace(/^Session (?:Rescheduled|Deleted):\s*/i, '')

  const summaryText = buildConciseSummary(isDeleted, before, after, current.message)

  const beforeTimeText = cleanPeriodLabel(before?.time || before?.slot || 'Assigned Period')
  const afterTimeText = cleanPeriodLabel(after?.time || after?.slot || 'Assigned Period')
  const dayChanged = Boolean(after && (before?.day !== after?.day || before?.date !== after?.date))
  const timeChanged = Boolean(after && beforeTimeText !== afterTimeText)
  const labChanged = Boolean(after && before?.lab && after?.lab && before.lab !== after.lab)

  const handleAcknowledge = async (navigateToRoutine = false) => {
    if (submittingId) return
    setSubmittingId(current.id)
    try {
      await acknowledgeNotif(current.id)
      if (navigateToRoutine) {
        const target =
          !isDeleted && scheduleId ? `/schedules?focusSlotId=${encodeURIComponent(scheduleId)}` : '/schedules'
        router.push(target)
      }
    } finally {
      setSubmittingId(null)
    }
  }

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="sched-ack-title"
      aria-describedby="sched-ack-desc"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
        }
      }}
      className="fixed inset-0 z-[10050] flex items-center justify-center bg-zinc-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xl">
        {/* Top Severity Banner */}
        <div
          className={`px-5 py-4 border-b flex items-start justify-between gap-3 ${
            isDeleted
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60'
              : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                isDeleted
                  ? 'bg-rose-600 text-white shadow-sm shadow-rose-600/30'
                  : 'bg-amber-500 text-zinc-950 shadow-sm shadow-amber-500/30'
              }`}
            >
              {isDeleted ? <Trash2 className="h-5 w-5" /> : <CalendarClock className="h-5 w-5" />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    isDeleted ? 'bg-rose-600 text-white' : 'bg-amber-500 text-zinc-950'
                  }`}
                >
                  {isDeleted ? 'Session Deleted' : 'Session Rescheduled'}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                  <ShieldAlert className="h-3.5 w-3.5 text-rose-500" />
                  Action Required
                </span>
              </div>
              <h2
                id="sched-ack-title"
                className="text-base font-bold text-zinc-900 dark:text-zinc-100 leading-snug mt-1.5"
              >
                {cleanTitle}
              </h2>
            </div>
          </div>

          {pendingAlerts.length > 1 && (
            <span className="shrink-0 text-xs font-bold px-2.5 py-1 rounded-full bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
              1 of {pendingAlerts.length}
            </span>
          )}
        </div>

        {/* Body Content */}
        <div id="sched-ack-desc" className="p-5 space-y-4">
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200 leading-relaxed">
            {summaryText}
          </p>

          {/* Timetable Comparison Card */}
          {before && (
            <div
              className={`grid gap-2.5 ${
                !isDeleted && after ? 'grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-stretch' : 'grid-cols-1'
              }`}
            >
              {/* Previous Timetable */}
              <div
                className={`rounded-xl border p-3.5 ${
                  isDeleted
                    ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/20'
                    : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/60'
                }`}
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2">
                  {isDeleted ? 'Removed Time Slot' : 'Previous Time'}
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                    <span
                      className={
                        isDeleted || dayChanged
                          ? 'line-through text-zinc-400 dark:text-zinc-500'
                          : 'font-medium text-zinc-700 dark:text-zinc-300'
                      }
                    >
                      {before.day || 'Scheduled Day'}
                      {before.date ? ` (${before.date})` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                    <span
                      className={
                        isDeleted || timeChanged || !dayChanged
                          ? 'line-through text-zinc-500 dark:text-zinc-400 font-medium'
                          : 'text-zinc-700 dark:text-zinc-300'
                      }
                    >
                      {beforeTimeText}
                    </span>
                  </div>
                  {before.lab && (
                    <div className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      <span
                        className={
                          isDeleted || labChanged
                            ? 'line-through text-zinc-400 dark:text-zinc-500'
                            : 'text-zinc-600 dark:text-zinc-400'
                        }
                      >
                        {before.lab}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Arrow + Updated Timetable */}
              {!isDeleted && after && (
                <>
                  <div className="flex items-center justify-center py-0.5 sm:py-0">
                    <div className="h-7 w-7 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 flex items-center justify-center rotate-90 sm:rotate-0">
                      <ArrowRight className="h-3.5 w-3.5" />
                    </div>
                  </div>

                  <div className="rounded-xl border border-emerald-300 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/25 p-3.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-2">
                      Updated Time
                    </div>
                    <div className="space-y-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>
                          {after.day || 'Scheduled Day'}
                          {after.date ? ` (${after.date})` : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-800 dark:text-emerald-300">{afterTimeText}</span>
                      </div>
                      {after.lab && (
                        <div className="flex items-center gap-2">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span>{after.lab}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Optional Reason Callout */}
          {reason && (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/50 px-3.5 py-2.5 text-xs">
              <span className="font-bold text-zinc-700 dark:text-zinc-300">Note: </span>
              <span className="text-zinc-600 dark:text-zinc-400">{reason}</span>
            </div>
          )}

          {/* Actor & Timestamp Metadata */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-zinc-500 dark:text-zinc-400 border-t border-zinc-100 dark:border-zinc-800">
            <span className="inline-flex items-center gap-1.5">
              <UserCheck className="h-3.5 w-3.5 text-zinc-400" />
              Updated by <strong className="text-zinc-700 dark:text-zinc-300">{actorName}</strong> ({actorRole})
            </span>
            <span>
              {new Date(current.created_at).toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })}
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-zinc-50 dark:bg-zinc-950/70 border-t border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            disabled={Boolean(submittingId)}
            onClick={() => handleAcknowledge(true)}
            className="gap-1.5 text-xs font-semibold"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Acknowledge & View Routine
          </Button>
          <Button
            type="button"
            disabled={Boolean(submittingId)}
            onClick={() => handleAcknowledge(false)}
            className={`gap-1.5 text-xs font-bold text-white ${
              isDeleted ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            {submittingId === current.id
              ? 'Recording...'
              : pendingAlerts.length > 1
              ? `I Acknowledge (${pendingAlerts.length - 1} more)`
              : 'I Acknowledge & Confirm'}
          </Button>
        </div>
      </div>
    </div>
  )
}
