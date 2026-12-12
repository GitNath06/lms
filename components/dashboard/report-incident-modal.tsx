'use client'

import React, { useState, useEffect, useMemo } from 'react'
import {
  AlertTriangle,
  X,
  Loader2,
  SlidersHorizontal,
  Check,
  UserPlus,
  Building2,
  Clock,
  Users,
  UserCheck,
  CalendarClock,
  Sparkles,
  AlertCircle,
} from 'lucide-react'
import { useIncidentState } from '@/hooks/use-incident-state'
import { useInfrastructureState } from '@/hooks/use-infrastructure-state'
import { useRoutineState } from '@/hooks/use-routine-state'
type RoutineSessionItem = ReturnType<typeof useRoutineState>['routines'][number]
import { getIssueCategories } from '@/app/actions/workstations'
import { lookupStudentsByRollsAction, LookedUpStudentRoll } from '@/app/actions/students'
import type { IssueCategoryRow } from '@/types/database'
import { getNepalDateStr } from '@/lib/nepali-date'
import { useUserScope } from '@/hooks/use-user-scope'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { IncidentPhotoUploader, UploadedPhoto } from '@/components/incidents/incident-photo-uploader'
import { formatClassBatchLabel } from '@/lib/master-data'

interface ReportIncidentModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: (msg: string) => void
  defaultLabId?: string
}

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

function getNepalNow() {
  const now = new Date()
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000
  return new Date(utcMs + 345 * 60000)
}

function detectActivePeriodSlot(periods: Array<{ id: string; name: string; label: string }>): string {
  if (!periods || periods.length === 0) return 'Period 2 (11:00 - 11:45)'
  try {
    const nepalDate = getNepalNow()
    const currentMins = nepalDate.getHours() * 60 + nepalDate.getMinutes()

    for (const p of periods) {
      const match = (p.label || '').match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/)
      if (match) {
        let startH = parseInt(match[1], 10)
        const startM = parseInt(match[2], 10)
        let endH = parseInt(match[3], 10)
        const endM = parseInt(match[4], 10)
        if (startH >= 1 && startH <= 5) startH += 12
        if (endH >= 1 && endH <= 6) endH += 12
        const startTotal = startH * 60 + startM
        const endTotal = endH * 60 + endM
        if (currentMins >= startTotal && currentMins <= endTotal) {
          return p.name + ' (' + p.label + ')'
        }
      }
    }
  } catch {}
  return periods[0].name + ' (' + periods[0].label + ')'
}

export default function ReportIncidentModal({
  isOpen,
  onClose,
  onSuccess,
  defaultLabId = 'comp',
}: ReportIncidentModalProps) {
  const { logIncident } = useIncidentState()
  const { faculty, classes, periods, labs } = useInfrastructureState()
  const { routines } = useRoutineState()
  const { scope, isTeacher } = useUserScope()

  const [categories, setCategories] = useState<IssueCategoryRow[]>([])
  const [isLoadingCats, setIsLoadingCats] = useState<boolean>(true)

  // Session Mode: 'scheduled' (auto-fetches from routine) vs 'unscheduled' (explicit class selection, never assumes 10 C)
  const [sessionMode, setSessionMode] = useState<'scheduled' | 'unscheduled'>('scheduled')
  const [selectedRoutineId, setSelectedRoutineId] = useState<string>('')
  const [hasInitializedMode, setHasInitializedMode] = useState<boolean>(false)

  const [labId, setLabId] = useState<string>(defaultLabId)
  const [periodSlot, setPeriodSlot] = useState<string>('Period 2 (11:00 - 11:45)')
  const [classId, setClassId] = useState<string>('')
  const [batchName, setBatchName] = useState<string>('')
  const [subjectName, setSubjectName] = useState<string>('')
  const [teacherName, setTeacherName] = useState<string>('')

  const [incidentType, setIncidentType] = useState<string>('')
  const [severity, setSeverity] = useState<'minor' | 'moderate' | 'major_critical'>('minor')
  const [equipmentName, setEquipmentName] = useState<string>('')
  const [incidentTitle, setIncidentTitle] = useState<string>('')
  const [isTitleEdited, setIsTitleEdited] = useState<boolean>(false)
  const [circumstances, setCircumstances] = useState<string>('')
  const [studentRolls, setStudentRolls] = useState<string>('')
  const [photos, setPhotos] = useState<UploadedPhoto[]>([])

  // Live Student Roll Lookup State
  const [lookedUpStudents, setLookedUpStudents] = useState<LookedUpStudentRoll[]>([])
  const [missingRolls, setMissingRolls] = useState<number[]>([])
  const [isLookingUpRolls, setIsLookingUpRolls] = useState<boolean>(false)

  const [showContextEditor, setShowContextEditor] = useState<boolean>(false)
  const [showStudentFields, setShowStudentFields] = useState<boolean>(false)
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const [formError, setFormError] = useState<string | null>(null)

  const availableClasses = useMemo(() => {
    if (isTeacher && scope?.assignedClasses && scope.assignedClasses.length > 0) {
      const filtered = classes.filter((c) => scope.assignedClasses.includes(c.name) || scope.assignedClasses.includes(c.id))
      return filtered.length > 0 ? filtered : classes
    }
    return classes
  }, [isTeacher, scope?.assignedClasses, classes])

  // Scheduled sessions relevant to the reporting user (or all active sessions for admin/lab in-charge)
  const scheduledSessions = useMemo(() => {
    const active = (routines || []).filter((r) => !r.isSkipped)
    if (isTeacher && scope) {
      const tId = (scope.teacherProfile as { teacherId?: string; id?: string } | null)?.teacherId || (scope.teacherProfile as { teacherId?: string; id?: string } | null)?.id
      const tName = (scope.fullName || '').toLowerCase().trim()
      const mine = active.filter((r) => {
        if (tId && r.teacherId === tId) return true
        if (tName && r.teacher && r.teacher.toLowerCase().includes(tName)) return true
        return false
      })
      return mine
    }
    return active
  }, [routines, isTeacher, scope])

  // Apply a selected scheduled routine session to auto-populate Lab, Period, Class & Subject
  const applyScheduledSession = (session: RoutineSessionItem) => {
    setSelectedRoutineId(session.id)
    if (session.labKey) setLabId(session.labKey)
    const periodObj = (periods || []).find((p) => p.id === session.slotId)
    setPeriodSlot(periodObj ? `${periodObj.name} (${session.timeSlot})` : session.timeSlot)

    const sessionClassRef = ((session as { classId?: string }).classId || session.grade || '').toLowerCase().trim()
    const matchedClass = classes.find(
      (c) =>
        c.id.toLowerCase().trim() === sessionClassRef ||
        c.name.toLowerCase().trim() === sessionClassRef
    )
    setClassId(matchedClass?.id || '')
    setBatchName(matchedClass?.name || session.grade || '')
    setSubjectName(
      session.subjectTitle
        ? `${session.subjectCode ? session.subjectCode + ' - ' : ''}${session.subjectTitle}`
        : ''
    )
    if (session.teacher) setTeacherName(session.teacher)
  }

  // Initialize modal state cleanly each time it opens
  useEffect(() => {
    if (!isOpen) {
      setHasInitializedMode(false)
      return
    }
    if (hasInitializedMode) return

    if (isTeacher && scope?.fullName) {
      setTeacherName(scope.fullName)
    } else if (!teacherName && faculty.length > 0) {
      setTeacherName(faculty[0].name)
    }

    if (scheduledSessions.length > 0) {
      setSessionMode('scheduled')
      const nepalNow = getNepalNow()
      const todayKey = DAY_KEYS[nepalNow.getDay()]
      const todaySession = scheduledSessions.find((s) => s.dayKey === todayKey) || scheduledSessions[0]
      applyScheduledSession(todaySession)
    } else {
      setSessionMode('unscheduled')
      setSelectedRoutineId('')
      setClassId('')
      setBatchName('')
      setSubjectName('')
      if (periods && periods.length > 0) {
        setPeriodSlot(detectActivePeriodSlot(periods))
      }
    }
    setHasInitializedMode(true)
  }, [isOpen, hasInitializedMode, scheduledSessions, isTeacher, scope?.fullName, faculty, periods])

  useEffect(() => {
    if (labs.length > 0 && !labs.some((lab) => lab.id === labId)) {
      setLabId(labs[0].id)
    }
  }, [labs, labId])

  useEffect(() => {
    if (!isOpen) return
    let mounted = true
    async function loadCategories() {
      setIsLoadingCats(true)
      try {
        const res = await getIssueCategories({ activeOnly: true })
        if (mounted && res.success && res.data) {
          setCategories(res.data)
        }
      } catch (err) {
        console.error('Failed to load issue categories from PostgreSQL:', err)
      } finally {
        if (mounted) setIsLoadingCats(false)
      }
    }
    loadCategories()
    return () => {
      mounted = false
    }
  }, [isOpen])

  // Live Roll No. Student Lookup whenever class + studentRolls change
  useEffect(() => {
    const targetClass = classId || batchName
    const rawRolls = studentRolls.trim()
    if (!targetClass || !rawRolls) {
      setLookedUpStudents([])
      setMissingRolls([])
      setIsLookingUpRolls(false)
      return
    }

    let cancelled = false
    setIsLookingUpRolls(true)
    const timer = setTimeout(async () => {
      try {
        const res = await lookupStudentsByRollsAction({
          classIdOrName: targetClass,
          rollsInput: rawRolls,
        })
        if (!cancelled && res.success) {
          setLookedUpStudents(res.students)
          setMissingRolls(res.missingRolls)
          if (res.classId && !classId) setClassId(res.classId)
        }
      } catch {
        // Ignore transient errors
      } finally {
        if (!cancelled) setIsLookingUpRolls(false)
      }
    }, 250)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [classId, batchName, studentRolls])

  const selectedLab = useMemo(
    () => labs.find((l) => l.id === labId) || labs[0],
    [labs, labId]
  )

  const scopedCategories = useMemo(() => {
    return categories.filter((cat) => {
      const ch = cat.channel || 'student_terminal'
      if (ch !== 'lab_incident' && ch !== 'both') return false
      const targets = Array.isArray(cat.target_labs) && cat.target_labs.length > 0 ? cat.target_labs : ['all']
      return targets.includes('all') || targets.includes(labId)
    })
  }, [categories, labId])

  const selectedCategoryObj = useMemo(
    () => scopedCategories.find((c) => c.name === incidentType) || scopedCategories[0] || null,
    [scopedCategories, incidentType]
  )

  useEffect(() => {
    if (scopedCategories.length === 0) return
    const stillValid = scopedCategories.some((c) => c.name === incidentType)
    if (!stillValid) {
      const first = scopedCategories[0]
      setIncidentType(first.name)
      const sev = first.default_severity
      setSeverity(sev === 'critical' ? 'major_critical' : sev === 'high' || sev === 'medium' ? 'moderate' : 'minor')
      setEquipmentName('')
    }
  }, [scopedCategories, incidentType])

  useEffect(() => {
    if (isTitleEdited) return
    const cleanCat = (incidentType || selectedCategoryObj?.name || '').trim()
    if (equipmentName.trim() && cleanCat) {
      setIncidentTitle(equipmentName.trim() + ' — ' + cleanCat)
    } else if (cleanCat) {
      setIncidentTitle(cleanCat)
    }
  }, [equipmentName, incidentType, selectedCategoryObj, isTitleEdited])

  if (!isOpen) return null

  const equipmentPresets =
    selectedCategoryObj && Array.isArray(selectedCategoryObj.quick_items) && selectedCategoryObj.quick_items.length > 0
      ? selectedCategoryObj.quick_items
      : ['Workstation / Equipment', 'Power / Switch', 'Lab Table / Fixture']

  const canSubmit = Boolean(
    batchName.trim() &&
      (incidentTitle.trim() || circumstances.trim() || equipmentName.trim() || photos.length > 0)
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!batchName.trim()) {
      setFormError('Please select a Scheduled Session or choose the Class / Batch for this incident.')
      return
    }
    if (!incidentTitle.trim() && !circumstances.trim() && !equipmentName.trim() && photos.length === 0) {
      setFormError('Snap a photo, pick an affected item, or enter a short note.')
      return
    }
    if (!labs.some((lab) => lab.id === labId)) {
      setFormError('Select a configured facility before reporting this incident.')
      return
    }

    setIsSubmitting(true)
    setFormError(null)
    try {
      const activeCatName = incidentType || selectedCategoryObj?.name || 'General Equipment Damage'
      const displayTitle =
        incidentTitle.trim() ||
        (equipmentName.trim()
          ? equipmentName.trim() + ' — ' + activeCatName
          : activeCatName + ' (' + (selectedLab?.name || labId) + ')')

      const primaryPhotoUrl = photos.length > 0 ? (photos[0].dataUrl || photos[0].previewUrl) : undefined
      const effectiveSessionLabel =
        sessionMode === 'unscheduled' && !periodSlot.toLowerCase().includes('unscheduled')
          ? `Unscheduled ? ${periodSlot}`
          : periodSlot

      const autoCircumstances =
        circumstances.trim() ||
        'Reported ' +
          activeCatName.toLowerCase() +
          (equipmentName.trim() ? ' on ' + equipmentName.trim() : '') +
          ' during ' +
          effectiveSessionLabel +
          '.'

      const res = await logIncident({
        lab_id: labId,
        schedule_id: sessionMode === 'scheduled' && selectedRoutineId ? selectedRoutineId : null,
        date: getNepalDateStr(),
        session_label: effectiveSessionLabel,
        subject_name: subjectName || ((selectedLab?.name || labId) + ' Practical Session'),
        subject_teacher_name: teacherName,
        class_id: classId || null,
        batch_name: batchName.trim(),
        title: displayTitle,
        circumstances: autoCircumstances,
        photo_url: primaryPhotoUrl,
        incident_type: activeCatName as any,
        severity,
        equipment_name: equipmentName.trim() || 'Lab Equipment',
        quantity: 1,
        student_rolls: studentRolls.trim() || undefined,
        involved_students: lookedUpStudents.length > 0 ? lookedUpStudents : undefined,
        resolution_notes: undefined,
        reported_by: teacherName,
        reported_by_id: scope?.userId || undefined,
      })

      if (res && !(res as any).success && (res as any).error) {
        setFormError((res as any).error)
        return
      }

      onClose()
      if (onSuccess) {
        onSuccess(
          severity === 'major_critical'
            ? 'Critical incident reported. High-priority alert routed to HOD and Admin.'
            : 'Incident reported. Notified Lab In-Charge and Admin.'
        )
      }
    } catch (err: any) {
      setFormError(err?.message || 'Failed to submit incident report.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150 select-none">
      <div className="relative w-full max-w-xl bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[88vh]">
        {/* Compact Header */}
        <div className="px-4 py-3.5 sm:px-5 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/60 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0">
              <AlertTriangle className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-heading font-bold text-zinc-950 dark:text-white truncate">
                Quick Incident Report
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                Pick scheduled session or unscheduled class, snap photo &amp; submit
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-sm font-sans flex-1 min-h-0">
            {formError && (
              <div className="p-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {/* 1. SNAP-FIRST PHOTO CAPTURE */}
            <div>
              <IncidentPhotoUploader
                photos={photos}
                onChange={setPhotos}
                disabled={isSubmitting}
              />
            </div>

            {/* 2. SCHEDULED SESSION AUTO-FETCH VS UNSCHEDULED EXPLICIT CLASS */}
            <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/50 p-3 space-y-2.5">
              {/* Session Source Mode Tabs */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 flex items-center gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5 text-indigo-500" />
                  <span>Session Source</span>
                </span>
                <div className="inline-flex p-0.5 rounded-lg bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setSessionMode('scheduled')
                      if (scheduledSessions.length > 0) {
                        const target =
                          scheduledSessions.find((s) => s.id === selectedRoutineId) || scheduledSessions[0]
                        applyScheduledSession(target)
                      }
                    }}
                    className={
                      'px-2.5 py-1 rounded-md transition-all cursor-pointer ' +
                      (sessionMode === 'scheduled'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-2xs'
                        : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200')
                    }
                  >
                    Scheduled ({scheduledSessions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSessionMode('unscheduled')
                      setSelectedRoutineId('')
                      setClassId('')
                      setBatchName('')
                      setSubjectName('')
                    }}
                    className={
                      'px-2.5 py-1 rounded-md transition-all cursor-pointer ' +
                      (sessionMode === 'unscheduled'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-2xs'
                        : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200')
                    }
                  >
                    Unscheduled
                  </button>
                </div>
              </div>

              {sessionMode === 'scheduled' ? (
                <div className="space-y-2">
                  {scheduledSessions.length > 0 ? (
                    <Select
                      value={selectedRoutineId}
                      onChange={(e) => {
                        const found = scheduledSessions.find((s) => s.id === e.target.value)
                        if (found) applyScheduledSession(found)
                      }}
                      className="h-9.5 text-xs bg-white dark:bg-zinc-900 font-medium"
                    >
                      {scheduledSessions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.day.slice(0, 3)} &bull; {s.timeSlot} &bull; {s.lab} &bull; {s.grade}
                          {s.subjectTitle ? ` (${s.subjectTitle})` : ''}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300 flex items-center justify-between gap-2">
                      <span>No scheduled routine sessions found for your profile.</span>
                      <button
                        type="button"
                        onClick={() => setSessionMode('unscheduled')}
                        className="font-bold underline shrink-0 cursor-pointer"
                      >
                        Switch to Unscheduled
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {labs.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                      {labs.map((lab) => {
                        const active = lab.id === labId
                        return (
                          <button
                            key={lab.id}
                            type="button"
                            onClick={() => setLabId(lab.id)}
                            className={
                              'px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer border ' +
                              (active
                                ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-950 dark:border-white shadow-2xs'
                                : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300')
                            }
                          >
                            {lab.name}
                          </button>
                        )
                      })}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 flex items-center gap-1">
                        <Users className="h-3 w-3 text-emerald-500" />
                        <span>Class / Batch</span> <span className="text-rose-500">*</span>
                      </label>
                      <Select
                        value={classId || batchName}
                        onChange={(e) => {
                          const val = e.target.value
                          const found = classes.find((c) => c.id === val || c.name === val)
                          setClassId(found?.id || val)
                          setBatchName(found?.name || val)
                        }}
                        className="h-9 text-xs bg-white dark:bg-zinc-900 font-semibold"
                      >
                        <option value="">-- Select Class (Required) --</option>
                        {availableClasses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {formatClassBatchLabel(c)}
                          </option>
                        ))}
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 flex items-center gap-1">
                        <Clock className="h-3 w-3 text-indigo-500" />
                        <span>Time / Period</span>
                      </label>
                      <Select value={periodSlot} onChange={(e) => setPeriodSlot(e.target.value)} className="h-9 text-xs bg-white dark:bg-zinc-900">
                        {(periods || []).map((s) => (
                          <option key={s.id} value={s.name + ' (' + s.label + ')'}>
                            {s.name} ({s.label})
                          </option>
                        ))}
                        <option value="Unscheduled / Non-Session Hours">Non-Session Hours</option>
                      </Select>
                    </div>
                  </div>
                </div>
              )}

              {/* Compact Context Summary Bar + Optional Override */}
              <div className="flex items-center justify-between gap-2 text-xs pt-1 border-t border-zinc-200/70 dark:border-zinc-800/80">
                <div className="flex flex-wrap items-center gap-1.5 text-zinc-600 dark:text-zinc-300 min-w-0">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {selectedLab?.name || labId}
                  </span>
                  <span className="text-zinc-300 dark:text-zinc-700">&bull;</span>
                  <span className="inline-flex items-center gap-1 font-medium">
                    <Clock className="h-3 w-3 text-indigo-500 shrink-0" />
                    <span className="truncate max-w-[130px]">{periodSlot.split('(')[0].trim()}</span>
                  </span>
                  <span className="text-zinc-300 dark:text-zinc-700">&bull;</span>
                  {batchName ? (
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400">
                      <Users className="h-3 w-3 shrink-0" />
                      <span>{batchName}</span>
                    </span>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400 font-semibold">
                      Select class
                    </span>
                  )}
                  {teacherName && (
                    <>
                      <span className="text-zinc-300 dark:text-zinc-700">&bull;</span>
                      <span className="inline-flex items-center gap-1 truncate max-w-[120px]">
                        <UserCheck className="h-3 w-3 text-zinc-400 shrink-0" />
                        <span className="truncate">{teacherName}</span>
                      </span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowContextEditor((prev) => !prev)}
                  className="px-2 py-1 rounded-lg text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  <span>{showContextEditor ? 'Done' : 'Edit'}</span>
                </button>
              </div>

              {showContextEditor && (
                <div className="pt-2.5 border-t border-zinc-200/70 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-3 gap-2.5 animate-in fade-in duration-150">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-zinc-500 flex items-center gap-1">
                      <Building2 className="h-3 w-3" /> Lab
                    </label>
                    <Select value={labId} onChange={(e) => setLabId(e.target.value)} className="h-9 text-xs">
                      {labs.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-zinc-500 flex items-center gap-1">
                      <Users className="h-3 w-3" /> Class
                    </label>
                    <Select
                      value={classId || batchName}
                      onChange={(e) => {
                        const val = e.target.value
                        const found = classes.find((c) => c.id === val || c.name === val)
                        setClassId(found?.id || val)
                        setBatchName(found?.name || val)
                      }}
                      className="h-9 text-xs"
                    >
                      <option value="">-- Select Class --</option>
                      {availableClasses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {formatClassBatchLabel(c)}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-zinc-500 flex items-center gap-1">
                      <UserCheck className="h-3 w-3" /> Teacher
                    </label>
                    {isTeacher ? (
                      <div className="h-9 px-2.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs font-medium flex items-center justify-between">
                        <span className="truncate">{teacherName}</span>
                        <Badge className="text-[9px] bg-indigo-500/10 text-indigo-500 border-indigo-500/20">Self</Badge>
                      </div>
                    ) : (
                      <Select value={teacherName} onChange={(e) => setTeacherName(e.target.value)} className="h-9 text-xs">
                        {faculty.map((f) => (
                          <option key={f.id} value={f.name}>
                            {f.name}
                          </option>
                        ))}
                      </Select>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 3. DB-SCOPED ISSUE CATEGORY & 3-PILL SEVERITY */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Issue Category <span className="text-rose-500">*</span>
                </label>
                <Select
                  value={incidentType}
                  disabled={isLoadingCats}
                  onChange={(e) => {
                    const val = e.target.value
                    setIncidentType(val)
                    const found = scopedCategories.find((c) => c.name === val || c.id === val)
                    if (found) {
                      const sev = found.default_severity
                      setSeverity(sev === 'critical' ? 'major_critical' : sev === 'high' || sev === 'medium' ? 'moderate' : 'minor')
                    }
                  }}
                  className="h-10 text-sm"
                >
                  {isLoadingCats ? (
                    <option value="">Loading categories...</option>
                  ) : scopedCategories.length > 0 ? (
                    scopedCategories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))
                  ) : (
                    <option value="General Equipment Damage">General Equipment Damage</option>
                  )}
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Severity
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 h-10">
                  {(
                    [
                      { id: 'minor', label: 'Minor', activeClass: 'bg-white dark:bg-zinc-800 text-emerald-600 dark:text-emerald-400 shadow-2xs' },
                      { id: 'moderate', label: 'Moderate', activeClass: 'bg-white dark:bg-zinc-800 text-amber-600 dark:text-amber-400 shadow-2xs' },
                      { id: 'major_critical', label: 'Critical', activeClass: 'bg-rose-600 text-white shadow-2xs' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSeverity(opt.id)}
                      className={
                        'rounded-lg text-xs font-bold transition-all cursor-pointer ' +
                        (severity === opt.id
                          ? opt.activeClass
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200')
                      }
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 4. DB-DRIVEN 1-TAP EQUIPMENT CHIPS + INPUT */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Affected Item / Station
                </label>
                <span className="text-[10px] text-zinc-400">Tap chip or type ID</span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {equipmentPresets.map((preset) => {
                  const selected = equipmentName.toLowerCase() === preset.toLowerCase()
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setEquipmentName(selected ? '' : preset)}
                      className={
                        'px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer flex items-center gap-1 ' +
                        (selected
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                          : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-indigo-400')
                      }
                    >
                      {selected && <Check className="h-3 w-3" />}
                      <span>{preset}</span>
                    </button>
                  )
                })}
              </div>

              <Input
                type="text"
                placeholder="Or type specific ID (e.g. PC-07, Multimeter #3, 50ml Burette)"
                value={equipmentName}
                onChange={(e) => setEquipmentName(e.target.value)}
                className="h-9.5 bg-white dark:bg-zinc-950 text-sm"
              />
            </div>

            {/* 5. AUTO-GENERATED HEADLINE + COMPACT NOTE */}
            <div className="space-y-2.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Summary Headline
                  </label>
                  {!isTitleEdited && (
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                      Auto-filled
                    </span>
                  )}
                </div>
                <Input
                  type="text"
                  placeholder="Short headline"
                  value={incidentTitle}
                  onChange={(e) => {
                    setIsTitleEdited(true)
                    setIncidentTitle(e.target.value)
                  }}
                  className="h-9.5 bg-white dark:bg-zinc-950 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Quick Note <span className="text-zinc-400 font-normal">(Optional)</span>
                </label>
                <textarea
                  rows={2}
                  value={circumstances}
                  onChange={(e) => setCircumstances(e.target.value)}
                  placeholder="Any extra detail (optional if photo attached)..."
                  className="flex w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 leading-snug placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors"
                />
              </div>
            </div>

            {/* 6. INVOLVED STUDENT ROLL(S) WITH LIVE ROSTER IDENTITY PREVIEW */}
            <div className="space-y-2">
              {!showStudentFields && !studentRolls ? (
                <button
                  type="button"
                  onClick={() => setShowStudentFields(true)}
                  className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 flex items-center gap-1.5 py-1 cursor-pointer transition-colors"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>+ Tag Student Roll(s) (if student-caused)</span>
                </button>
              ) : (
                <div className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800/80 space-y-2 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-rose-500" />
                      <span>Involved Student Roll No(s)</span>
                      {batchName && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                          {batchName}
                        </span>
                      )}
                    </label>
                    {isLookingUpRolls && (
                      <span className="text-[10px] font-mono text-indigo-500 flex items-center gap-1">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        <span>Looking up roster...</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Input
                      type="text"
                      placeholder={
                        batchName
                          ? `Type Roll No(s) in ${batchName}, e.g. 14 or 12, 19`
                          : 'Select Class first, then enter Roll No(s), e.g. 14'
                      }
                      value={studentRolls}
                      onChange={(e) => setStudentRolls(e.target.value)}
                      className="h-9 bg-white dark:bg-zinc-950 text-xs flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setStudentRolls('')
                        setLookedUpStudents([])
                        setMissingRolls([])
                        setShowStudentFields(false)
                      }}
                      className="p-2 rounded-lg text-zinc-400 hover:text-zinc-600 cursor-pointer"
                      title="Hide student field"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {!batchName && studentRolls.trim() && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>Select a Class above to verify student name from the roster.</span>
                    </p>
                  )}

                  {lookedUpStudents.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                      {lookedUpStudents.map((st) => (
                        <div
                          key={st.student_id}
                          className="flex items-center gap-2.5 p-2 rounded-xl bg-emerald-500/5 border border-emerald-500/25 text-xs"
                        >
                          <div className="h-8 w-8 rounded-full overflow-hidden bg-zinc-200 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 flex items-center justify-center shrink-0">
                            {st.photo_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={st.photo_url} alt={st.full_name} className="h-full w-full object-cover" />
                            ) : (
                              <span className="font-bold text-emerald-700 dark:text-emerald-300">
                                {st.full_name.slice(0, 1).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-zinc-900 dark:text-white truncate">
                              {st.full_name}
                            </div>
                            <div className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                              Roll #{st.roll_number} &bull; {batchName}
                              {st.section ? ` (Sec ${st.section})` : ''}
                            </div>
                          </div>
                          <Sparkles className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                        </div>
                      ))}
                    </div>
                  )}

                  {missingRolls.length > 0 && batchName && !isLookingUpRolls && (
                    <div className="text-[11px] font-mono text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Roll #{missingRolls.join(', #')} not found in active {batchName} roster (will still be saved as typed).
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Sticky Thumb-Friendly Footer */}
          <div className="p-3.5 px-5 border-t border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/95 dark:bg-zinc-900/95 backdrop-blur-xs shrink-0 flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
              className="h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
            >
              Cancel
            </Button>

            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting || !canSubmit}
              className={
                'h-10 px-5 rounded-xl text-xs sm:text-sm font-bold text-white gap-2 shadow-xs cursor-pointer flex-1 sm:flex-initial justify-center ' +
                (severity === 'major_critical'
                  ? 'bg-rose-600 hover:bg-rose-500'
                  : 'bg-indigo-600 hover:bg-indigo-500')
              }
            >
              {isSubmitting ? (
                <span className="flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Submitting...</span>
                </span>
              ) : (
                <>
                  <AlertTriangle className="h-4 w-4" />
                  <span>{severity === 'major_critical' ? 'Escalate Critical Report' : 'Submit Report'}</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
