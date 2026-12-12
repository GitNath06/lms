'use client'

import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import {
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Clock,
  Wrench,
  RotateCcw,
  Send,
  X,
  UserCheck,
  Building2,
  Calendar,
  FileText,
  ShieldAlert,
  ShieldCheck,
  Camera,
  Maximize2,
} from 'lucide-react'
import { LabIncidentRecord, useIncidentState } from '@/hooks/use-incident-state'
import { lookupStudentsByRollsAction, type LookedUpStudentRoll } from '@/app/actions/students'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'

interface IncidentDrawerProps {
  incident: LabIncidentRecord | null
  isOpen: boolean
  onClose: () => void
  userRole?: 'super_admin' | 'lab_incharge' | 'hod' | 'teacher' | 'faculty'
}

export default function IncidentDrawer({
  incident,
  isOpen,
  onClose,
  userRole = 'lab_incharge',
}: IncidentDrawerProps) {
  const { resolveIncident, escalateToHOD } = useIncidentState()

  const [isEscalating, setIsEscalating] = useState(false)
  const [escalationReason, setEscalationReason] = useState('')
  const [resolutionNotes, setResolutionNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const [involvedStudents, setInvolvedStudents] = useState<LookedUpStudentRoll[]>([])

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!incident) {
      setInvolvedStudents([])
      return
    }
    const classRef = (incident as any).class_id || incident.batch_name
    if (classRef && incident.student_rolls) {
      lookupStudentsByRollsAction({ classIdOrName: classRef, rollsInput: incident.student_rolls })
        .then((res) => setInvolvedStudents(res.success && res.students ? res.students : []))
        .catch(() => setInvolvedStudents([]))
    } else {
      setInvolvedStudents([])
    }
  }, [incident])

  if (!isOpen || !incident || !mounted) return null

  const isCritical = incident.severity === 'major_critical'
  const isModerate = incident.severity === 'moderate'
  const isEscalated = incident.status === 'escalated_to_hod' || incident.escalated_to_hod
  const isResolved = incident.status === 'resolved'

  const canManage = userRole === 'super_admin' || userRole === 'lab_incharge' || userRole === 'hod'

  const handleStatusChange = async (newStatus: 'under_repair' | 'replaced' | 'resolved') => {
    if (!canManage) return
    setIsSubmitting(true)
    try {
      const resolverTitle =
        userRole === 'hod'
          ? 'Head of Department'
          : userRole === 'super_admin'
          ? 'Super Admin'
          : 'Lab In-Charge'

      await resolveIncident(incident.id, {
        status: newStatus,
        resolution_notes: resolutionNotes || `Marked as ${newStatus.replace('_', ' ')} by ${resolverTitle}`,
        resolved_by: resolverTitle,
      })
      onClose()
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleEscalate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!escalationReason.trim() || !canManage) return
    setIsSubmitting(true)
    try {
      await escalateToHOD(incident.id, escalationReason.trim())
      setIsEscalating(false)
      onClose()
    } finally {
      setIsSubmitting(false)
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/70 backdrop-blur-md animate-in fade-in duration-200 select-none overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col max-h-[calc(100dvh-2rem)] my-auto">
        {/* Header */}
        <div
          className={`p-5 px-6 border-b flex items-center justify-between ${
            isCritical
              ? 'bg-rose-50/80 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60'
              : isModerate
              ? 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60'
              : 'bg-zinc-50 dark:bg-zinc-950/50 border-zinc-200 dark:border-zinc-800'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`p-2 rounded-xl ${
                isCritical
                  ? 'bg-rose-500 text-white shadow-rose-500/30'
                  : isModerate
                  ? 'bg-amber-500 text-white shadow-amber-500/30'
                  : 'bg-indigo-500 text-white shadow-indigo-500/30'
              } shadow-sm`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Case #{incident.id}
                </span>
                <Badge
                  variant={isCritical ? 'destructive' : isModerate ? 'warning' : 'indigo'}
                  className="text-[10px] uppercase font-bold"
                >
                  {incident.severity.replace('_', ' ')}
                </Badge>
              </div>
              <h2 className="text-base font-bold text-zinc-950 dark:text-white mt-0.5">
                {incident.title}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-4 font-sans text-xs">
          {/* Status Progression Banner */}
          <div className="p-3 px-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/40 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-zinc-400" />
              <span className="text-zinc-600 dark:text-zinc-400">Current Status:</span>
              <Badge
                variant={
                  isResolved
                    ? 'success'
                    : isEscalated
                    ? 'destructive'
                    : incident.status === 'under_repair'
                    ? 'info'
                    : incident.status === 'replaced'
                    ? 'indigo'
                    : 'warning'
                }
                className="font-bold uppercase text-[10px]"
              >
                {incident.status.replace('_', ' ')}
              </Badge>
            </div>

            {incident.resolved_by && (
              <span className="text-[11px] text-zinc-400">
                Actioned by: <strong>{incident.resolved_by}</strong>
              </span>
            )}
          </div>

          {/* HOD Escalation Alert Notice if active */}
          {isEscalated && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-800 dark:text-rose-200 space-y-1">
              <div className="flex items-center gap-2 font-bold text-xs">
                <ShieldAlert className="h-4 w-4 text-rose-500" />
                <span>Escalated to Head of Department (HOD)</span>
              </div>
              <p className="text-[11px] font-sans text-zinc-700 dark:text-zinc-300 pl-6">
                <strong>Justification:</strong> {incident.escalation_reason || 'Requires institutional inspection and HOD review.'}
              </p>
            </div>
          )}

          {/* 4 Metadata Chips */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/30 border border-zinc-200/50 dark:border-zinc-800">
              <span className="text-[10px] font-mono text-zinc-400 uppercase">Facility Room</span>
              <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100 uppercase mt-0.5 flex items-center gap-1.5">
                <Building2 className="h-3 w-3 text-indigo-500" />
                <span>{incident.lab_id} Lab</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/30 border border-zinc-200/50 dark:border-zinc-800">
              <span className="text-[10px] font-mono text-zinc-400 uppercase">Period / Date</span>
              <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100 mt-0.5 flex items-start gap-1.5 leading-snug">
                <Calendar className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <div>{incident.session_label || 'Practical Session'}</div>
                  {incident.date && (
                    <div className="text-[10px] font-mono font-normal text-zinc-400 mt-0.5">{incident.date}</div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/30 border border-zinc-200/50 dark:border-zinc-800">
              <span className="text-[10px] font-mono text-zinc-400 uppercase">Class Batch</span>
              <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate mt-0.5">
                {incident.batch_name} ({incident.subject_name.split(' - ')[0]})
              </div>
            </div>

            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/30 border border-zinc-200/50 dark:border-zinc-800">
              <span className="text-[10px] font-mono text-zinc-400 uppercase">Reported By / Faculty</span>
              <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5 mt-0.5 truncate">
                <UserCheck className="h-3 w-3 text-emerald-500" />
                <span className="truncate">{incident.subject_teacher_name}</span>
              </div>
            </div>
          </div>

          {/* Detailed Incident Circumstances (What Happened) */}
          <div className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-indigo-500" />
                Incident Circumstances & Description
              </span>
              <span className="text-[10px] text-zinc-400 uppercase">
                Reported by {incident.reported_by}
              </span>
            </div>
            <p className="text-xs font-sans text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed">
              {incident.resolution_notes || incident.title}
            </p>
            {incident.student_rolls && (
              <div className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800/80 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-zinc-400 font-bold uppercase">Involved / Responsible Student(s)</span>
                  <span className="font-mono font-bold text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded">
                    Roll: {incident.student_rolls}
                  </span>
                </div>
                {involvedStudents.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {involvedStudents.map((st) => (
                      <div key={st.student_id} className="flex items-center gap-2.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-2 rounded-xl">
                        <div className="h-9 w-9 rounded-full overflow-hidden bg-zinc-800 flex items-center justify-center shrink-0">
                          {st.photo_url ? (
                            <img src={st.photo_url} alt={st.full_name} className="h-full w-full object-cover" />
                          ) : (
                            <span className="text-xs font-bold text-indigo-300">{st.full_name.slice(0, 1).toUpperCase()}</span>
                          )}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-zinc-900 dark:text-white">{st.full_name}</div>
                          <div className="text-[10px] font-mono text-zinc-400">
                            Roll {st.roll_number} {st.section ? `• Sec ${st.section}` : ''} • {incident.batch_name}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] font-mono text-zinc-500">
                    Roll {incident.student_rolls} {incident.batch_name ? `(No matching student profile in ${incident.batch_name} roster)` : ''}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Attached Photo Evidence */}
          {incident.photo_url && (
            <div className="p-3.5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5 font-sans">
                  <Camera className="h-4 w-4 text-indigo-500" />
                  <span>Photo Evidence / Damage Documentation</span>
                </span>
                <span className="text-[10px] font-mono text-zinc-400">Attached Record</span>
              </div>
              <div
                onClick={() => setLightboxUrl(incident.photo_url!)}
                className="relative rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-700 bg-zinc-950 cursor-pointer group min-h-44 max-h-72 w-full flex items-center justify-center shadow-2xs"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={incident.photo_url}
                  alt="Incident Evidence"
                  className="w-full max-h-72 object-contain group-hover:scale-[1.01] transition-transform duration-200"
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white text-xs font-medium">
                  <Maximize2 className="h-4 w-4" />
                  <span>Tap to zoom photo</span>
                </div>
              </div>
            </div>
          )}

          {/* Non-authorized Standard User notice */}
          {!canManage && (
            <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-500 text-[11px] flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-zinc-400" />
              <span>Standard User View: Report logged to Lab In-Charge, Super Admin & HOD. Status updates are managed by authorized lab authorities.</span>
            </div>
          )}

          {/* Operational Resolution Input (For Authorized In-Charge / Admin / HOD) */}
          {canManage && !isResolved && (
            <div className="space-y-1.5 pt-1">
              <label className="text-xs font-mono font-bold text-zinc-600 dark:text-zinc-400 uppercase flex items-center justify-between">
                <span>Technical Action / Resolution Notes</span>
                <span className="text-[10px] text-zinc-400 font-normal">Optional technical or store notes</span>
              </label>
              <Input
                type="text"
                placeholder="e.g. Repaired in workshop or replaced from store"
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                className="text-xs bg-white dark:bg-zinc-800/40"
              />
            </div>
          )}

          {/* Escalation Input Dialog */}
          {canManage && isEscalating && (
            <form
              onSubmit={handleEscalate}
              className="p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 space-y-3"
            >
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-zinc-950 dark:text-white uppercase">
                <Send className="h-3.5 w-3.5 text-rose-500" />
                <span>Specify Reason for Forwarding to HOD</span>
              </div>
              <Input
                type="text"
                required
                placeholder="Reason for HOD escalation..."
                value={escalationReason}
                onChange={(e) => setEscalationReason(e.target.value)}
                className="text-xs bg-white dark:bg-zinc-900"
                autoFocus
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setIsEscalating(false)}
                  className="h-8 text-xs font-mono"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmitting}
                  className="h-8 text-xs font-mono bg-rose-600 hover:bg-rose-700 text-white font-bold"
                >
                  Forward to HOD
                </Button>
              </div>
            </form>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 px-6 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 flex flex-wrap items-center justify-between gap-3">
          <div>
            {canManage && !isResolved && !isEscalating && !isEscalated && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setIsEscalating(true)}
                className="h-8 text-xs font-mono text-rose-600 hover:text-rose-700 border-rose-200 dark:border-rose-900/60 gap-1.5 font-bold"
              >
                <Send className="h-3 w-3" />
                <span>Forward to HOD</span>
              </Button>
            )}
          </div>

          <div className="w-full sm:w-auto grid grid-cols-2 sm:flex items-center gap-2">
            {canManage && !isResolved ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={() => handleStatusChange('under_repair')}
                  className="h-8 text-xs font-mono gap-1.5 w-full sm:w-auto"
                >
                  <Wrench className="h-3 w-3 text-sky-500" />
                  <span>Mark Under Repair</span>
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={() => handleStatusChange('replaced')}
                  className="h-8 text-xs font-mono gap-1.5 w-full sm:w-auto"
                >
                  <RotateCcw className="h-3 w-3 text-indigo-500" />
                  <span>Mark Replaced</span>
                </Button>

                <Button
                  size="sm"
                  disabled={isSubmitting}
                  onClick={() => handleStatusChange('resolved')}
                  className="col-span-2 sm:col-span-1 h-8 text-xs font-mono bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 font-bold shadow-xs w-full sm:w-auto justify-center"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Close as Resolved</span>
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={onClose}
                className="col-span-2 sm:col-span-1 h-8 text-xs font-mono w-full sm:w-auto"
              >
                Close View
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Lightbox Modal for Photo Evidence */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[10001] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setLightboxUrl(null)}
        >
          <div
            className="relative max-w-3xl max-h-[85vh] rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              className="absolute top-3 right-3 p-1.5 rounded-full bg-black/70 hover:bg-black text-white transition-colors z-10 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxUrl}
              alt="Full Evidence Preview"
              className="max-h-[85vh] w-auto object-contain"
            />
          </div>
        </div>
      )}
    </div>,
    document.body
  )
}
