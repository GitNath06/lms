'use client'

import React, { useState, useMemo, useCallback, useEffect } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  Check,
  CheckCircle2,
  AlertCircle,
  Merge,
  Clock,
  Users,
  Trash2,
  Split,
  CalendarPlus,
  UserCheck,
  AlertTriangle,
  Receipt,
  RotateCcw,
  Wrench,
  Building2,
  Info,
  Pencil,
  Loader2,
  Calendar,
} from 'lucide-react'
import {
  MasterRoutineItem,
  DAYS,
  DayKey,
  formatGradeBadge,
  formatClassBatchLabel,
  isLabBusyInSlot,
  isTeacherBusyInSlot,
  getOccupiedLabsInSlot,
  matchesGrade,
  computeCombinedTimeRange,
} from '@/lib/master-data'
import { getNepalDateStr } from '@/lib/nepali-date'
import { PracticalLogRecord } from '@/hooks/use-logs-state'
import { createPracticalLog } from '@/app/actions/logs'
import { getIssueCategories } from '@/app/actions/workstations'
import { lookupStudentsByRollsAction, LookedUpStudentRoll } from '@/app/actions/students'
import type { IssueCategoryRow } from '@/types/database'
import { IncidentPhotoUploader, UploadedPhoto } from '@/components/incidents/incident-photo-uploader'
import { UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { useInfrastructureState } from '@/hooks/use-infrastructure-state'
import { NepaliDatePicker } from '@/components/ui/nepali-date-picker'
import { useSubstitutionState } from '@/hooks/use-substitution-state'
import { useIncidentState } from '@/hooks/use-incident-state'
import { UserProfile } from '@/app/actions/auth'
import { resolveUserScope } from '@/lib/context/user-scope'


export type ModalMode = 'log' | 'skip' | 'merge' | 'adhoc' | 'book' | 'delete' | 'edit' | 'substitute' | 'incident'

interface SessionActionModalProps {
  isOpen: boolean
  onClose: () => void
  session: MasterRoutineItem | any
  existingLog?: PracticalLogRecord | null
  allRoutines?: MasterRoutineItem[] | any[]
  initialMode?: ModalMode
  currentUser?: UserProfile | null
  onSuccess?: (message: string) => void
  onDeleteSession?: (sessionId: string) => void
  onExtendSession?: (sessionId: string, span: number) => void
  onMergeSession?: (
    sessionId: string,
    nextSessionId?: string,
    mergedCode?: string,
    mergedTitle?: string,
    mergedGrade?: string,
    mergedTeacher?: string
  ) => void
  onUnmergeSession?: (sessionId: string) => void
  onAddSession?: (session: MasterRoutineItem | any) => void | Promise<{ success: boolean; error?: string } | void | any>
  onUpdateSession?: (sessionId: string, updatedFields: Partial<MasterRoutineItem>) => void
  onSaveLog?: (logData: Omit<PracticalLogRecord, 'id' | 'createdAt'> & { id?: string; seatingSnapshot?: any[]; seating_snapshot?: any[] }) => void | Promise<void>
  onSkipSession?: (sessionId: string, reason: string) => void | Promise<void>
  onUnskipSession?: (sessionId: string) => void | Promise<void>
  onApproveSession?: (sessionId: string) => void | Promise<void>
  onRejectSession?: (sessionId: string, reason?: string) => void | Promise<void>
  seatingSnapshot?: any[]
  initialTotalStudents?: number
  initialAbsentRolls?: number[]
  initialAbsentCount?: number
  sessionDate?: string
}

export default function SessionActionModal(props: SessionActionModalProps) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!props.isOpen || !mounted) return null

  return createPortal(
    <SessionActionModalContent
      key={`${props.session?.isAdHoc ? 'new-adhoc-booking' : (props.session?.id || 'new')}-${props.initialMode}-${props.session?.dayKey || 'day'}-${props.session?.slotId || 'slot'}`}
      {...props}
    />,
    document.body
  )
}

function SessionActionModalContent({
  onClose,
  session,
  existingLog = null,
  allRoutines = [],
  initialMode = 'log',
  currentUser = null,
  onSuccess,
  onDeleteSession,
  onMergeSession,
  onUnmergeSession,
  onAddSession,
  onUpdateSession,
  onSaveLog,
  onSkipSession,
  onUnskipSession,
  onApproveSession,
  onRejectSession,
  seatingSnapshot,
  initialTotalStudents,
  initialAbsentRolls,
  initialAbsentCount,
  sessionDate,
}: SessionActionModalProps) {
  const isBookingMode =
    initialMode === 'book' ||
    initialMode === 'adhoc'

  const [activeTab, setActiveTab] = useState<ModalMode>(isBookingMode ? 'book' : initialMode === 'edit' ? 'log' : initialMode)

  const userScope = resolveUserScope(currentUser)
  const isTeacher = userScope.isTeacher
  const teacherName = userScope.teacherProfile?.name || currentUser?.full_name || ''
  const isOwnSession =
    !isTeacher ||
    (session?.teacher && (
      session.teacher.toLowerCase().includes(teacherName.toLowerCase()) ||
      teacherName.toLowerCase().includes(session.teacher.toLowerCase())
    )) ||
    (session?.requestedBy && (
      session.requestedBy.toLowerCase().includes(teacherName.toLowerCase()) ||
      teacherName.toLowerCase().includes(session.requestedBy.toLowerCase())
    ))

  const {
    faculty: infraFaculty,
    subjects: infraSubjects,
    classes: infraClasses,
    labs: infraLabs,
    periods: infraPeriods,
    getHolidayForDate,
  } = useInfrastructureState()

  const todayStr = getNepalDateStr(new Date())
  const holidayItem = getHolidayForDate(todayStr)
  
 const isHoliday = Boolean(holidayItem)

  const allClasses = (infraClasses && infraClasses.length > 0) ? infraClasses : []
  const allPeriods = (infraPeriods && infraPeriods.length > 0) ? infraPeriods : []
  const allLabs = (infraLabs && infraLabs.length > 0) ? infraLabs : []

// 1. Resolve all subject assignments owned by this teacher first
  const teacherOwnedSubjects = useMemo(() => {
    if (!isTeacher) return []
    const rawSubs = (infraSubjects && infraSubjects.length > 0) ? infraSubjects : []
    const ownedFromInfra = rawSubs.filter((s) => {
      const subTeacherId = (s as any).teacherId || ''
      if (currentUser?.id && subTeacherId) {
        return subTeacherId === currentUser.id
      }
      const subCode = s.code.trim().toLowerCase()
      const subTitle = s.title.trim().toLowerCase()
      return userScope.assignedSubjects.some((asub) => {
        const assignedCsId = (asub as any).classSubjectId
        const gradeMatches = !asub.grade || s.grade === asub.grade || matchesGrade(s.grade, asub.grade)
        return (
          (assignedCsId && ((s as any).classSubjectId === assignedCsId || (s as any).id === assignedCsId)) ||
          (gradeMatches && (
            asub.code.trim().toLowerCase() === subCode ||
            (subTitle.length > 0 && asub.title.trim().toLowerCase() === subTitle)
          ))
        )
      })
    })

    const seen = new Set<string>()
    const unique: typeof ownedFromInfra = []
    for (const s of ownedFromInfra) {
      const key = (s as any).classSubjectId || (s as any).id || `${s.grade}::${s.code.trim().toUpperCase()}`
      if (!seen.has(key)) {
        seen.add(key)
        unique.push(s)
      }
    }
    return unique
  }, [isTeacher, infraSubjects, currentUser?.id, userScope.assignedSubjects])

  // 2. Derive allowed classes strictly from the teacher's assigned subjects
  const scopedClasses = useMemo(() => {
    if (!isTeacher) return allClasses

    const allowedGradeNames = new Set<string>(userScope.assignedClasses)
    for (const s of teacherOwnedSubjects) {
      if (s.grade) allowedGradeNames.add(s.grade)
    }

    if (allowedGradeNames.size === 0) return []

    const matched = allClasses.filter((c) =>
      Array.from(allowedGradeNames).some(
        (ag) => ag === c.name || matchesGrade(c.name, ag) || matchesGrade(ag, c.name)
      )
    )

    if (matched.length > 0) return matched
    return Array.from(allowedGradeNames).map((name) => ({ id: name, name }))
  }, [isTeacher, allClasses, teacherOwnedSubjects, userScope.assignedClasses])

  const rawInitialGrade = formatGradeBadge(session?.grade || '12C')
  const initialGrade = isTeacher
    ? (scopedClasses.find((c: any) => c.name === rawInitialGrade || matchesGrade(c.name, rawInitialGrade))?.name ||
       scopedClasses[0]?.name ||
       '')
    : rawInitialGrade

  // 3. Filter subjects for the selected class
  const getSubjectsForGrade = useCallback((gradeName: string) => {
    if (isTeacher) {
      if (teacherOwnedSubjects.length === 0) return []
      const direct = teacherOwnedSubjects.filter((s) => s.grade === gradeName)
      if (direct.length > 0) return direct
      const fuzzy = teacherOwnedSubjects.filter((s) => matchesGrade(s.grade, gradeName))
      if (fuzzy.length > 0) return fuzzy
      return teacherOwnedSubjects
    }

    const rawSubs = (infraSubjects && infraSubjects.length > 0) ? infraSubjects : []
    const direct = rawSubs.filter((s) => s.grade === gradeName)
    let candidate = direct
    if (candidate.length === 0) {
      const fuzzy = rawSubs.filter((s) => matchesGrade(s.grade, gradeName))
      if (fuzzy.length > 0) candidate = fuzzy
    }
    if (candidate.length === 0) {
      candidate = rawSubs
    }

    const seenCodes = new Set<string>()
    const uniqueCandidate: typeof candidate = []
    for (const s of candidate) {
      const code = s.code.trim().toUpperCase()
      if (!seenCodes.has(code)) {
        seenCodes.add(code)
        uniqueCandidate.push(s)
      }
    }
    return uniqueCandidate
  }, [isTeacher, teacherOwnedSubjects, infraSubjects])

  // Booking form state
  const [bookDayKey, setBookDayKey] = useState<DayKey>(session?.dayKey || 'mon')
  const [bookSlotId, setBookSlotId] = useState<string>(session?.slotId || 't2')
  const [bookGrade, setBookGrade] = useState<string>(initialGrade)

  // Reactive bookClassSubjects dependent on bookGrade
  const bookClassSubjects = useMemo(() => {
    return getSubjectsForGrade(bookGrade)
  }, [getSubjectsForGrade, bookGrade])

  const initialBookSub = bookClassSubjects[0] || (!isTeacher ? infraSubjects?.[0] : null) || { code: '', title: '', labId: '' }
  const initialCls = scopedClasses.find((c: any) => c.name === initialGrade) || allClasses.find((c: any) => c.name === initialGrade)

  const [bookSubjectCode, setBookSubjectCode] = useState<string>(session?.subjectCode || initialBookSub.code)
  const [bookSubjectTitle, setBookSubjectTitle] = useState<string>(session?.subjectTitle || initialBookSub.title)
  const [bookLabKey, setBookLabKey] = useState<MasterRoutineItem['labKey']>(
    (session?.labKey || initialBookSub.labId || '') as MasterRoutineItem['labKey']
  )
  const [bookTeacher, setBookTeacher] = useState<string>(
    isTeacher
      ? teacherName
      : (session?.teacher || (initialBookSub as any)?.teacherName || '')
  )

  const isExistingSavedSession = Boolean(session?.id && !session.id.startsWith('adhoc-') && session?.subjectCode)

  // 4. Auto-sync Class, Subject & Auto-Paired Lab once async infrastructure data loads
  useEffect(() => {
    if (!isTeacher || isExistingSavedSession) return
    if (scopedClasses.length === 0) return

    const validClass = scopedClasses.find(
      (c: any) => c.name === bookGrade || matchesGrade(c.name, bookGrade)
    )
    const targetGrade = validClass ? validClass.name : scopedClasses[0].name
    if (targetGrade !== bookGrade) {
      setBookGrade(targetGrade)
      return
    }

    if (bookClassSubjects.length > 0) {
      const stillValid = bookClassSubjects.some(
        (s) => s.code.trim().toLowerCase() === bookSubjectCode.trim().toLowerCase()
      )
      if (!bookSubjectCode || !stillValid) {
        const firstSub = bookClassSubjects[0]
        setBookSubjectCode(firstSub.code)
        setBookSubjectTitle(firstSub.title)
        if (firstSub.labId) {
          setBookLabKey(firstSub.labId as MasterRoutineItem['labKey'])
        }
      }
    }
  }, [isTeacher, isExistingSavedSession, scopedClasses, bookGrade, bookClassSubjects, bookSubjectCode])

  const [bookIsRecurring, setBookIsRecurring] = useState<boolean>(Boolean(session && !session.isAdHoc && !session.specificDate && !session.id?.startsWith('adhoc-')))
  const [bookTeacherId, setBookTeacherId] = useState<string | null>(() => {
    if (isTeacher) return currentUser?.id || null
    if (session?.teacherId) return session.teacherId
    const fac = infraFaculty.find((f) => f.name === (session?.teacher || (initialBookSub as any)?.teacherName || ''))
    return fac?.id || (initialBookSub as any)?.teacherId || null
  })
  const [bookSpan, setBookSpan] = useState<number>(session?.span || 1)
  const [bookStudents, setBookStudents] = useState<number>(
    (initialCls as any)?.capacity || (initialCls as any)?.strength || session?.defaultStudents || 0
  )

  // Scope Admin/In-Charge Instructor options to teachers assigned to the selected Class & Subject
  const { scopedBookingFaculty, hasAssignedSubjectFaculty } = useMemo(() => {
    if (isTeacher || !infraFaculty || infraFaculty.length === 0) {
      return { scopedBookingFaculty: infraFaculty || [], hasAssignedSubjectFaculty: false }
    }

    const rawSubs = (infraSubjects && infraSubjects.length > 0) ? infraSubjects : []
    const normCode = (bookSubjectCode || '').trim().toLowerCase()
    const matchingMappings = rawSubs.filter((s) => {
      const gradeMatches = !bookGrade || s.grade === bookGrade || matchesGrade(s.grade, bookGrade)
      const codeMatches = !normCode || s.code.trim().toLowerCase() === normCode
      return gradeMatches && codeMatches
    })

    const assignedIds = new Set<string>()
    const assignedNames = new Set<string>()
    for (const m of matchingMappings) {
      if ((m as any).teacherId) assignedIds.add(String((m as any).teacherId))
      if ((m as any).teacherName) assignedNames.add(String((m as any).teacherName).trim().toLowerCase())
    }

    const matched = infraFaculty.filter(
      (f) => assignedIds.has(String(f.id)) || assignedNames.has(f.name.trim().toLowerCase())
    )

    if (matched.length > 0) {
      if (isExistingSavedSession && session?.teacher) {
        const alreadyIncluded = matched.some(
          (f) => f.name.trim().toLowerCase() === session.teacher.trim().toLowerCase()
        )
        if (!alreadyIncluded) {
          const existingFac = infraFaculty.find(
            (f) => f.name.trim().toLowerCase() === session.teacher.trim().toLowerCase()
          )
          if (existingFac) {
            return { scopedBookingFaculty: [existingFac, ...matched], hasAssignedSubjectFaculty: true }
          }
        }
      }
      return { scopedBookingFaculty: matched, hasAssignedSubjectFaculty: true }
    }

    return { scopedBookingFaculty: infraFaculty, hasAssignedSubjectFaculty: false }
  }, [isTeacher, infraFaculty, infraSubjects, bookGrade, bookSubjectCode, isExistingSavedSession, session?.teacher])

  // Auto-pair Instructor for Admin/In-Charge when Class/Subject or async infrastructure loads
  useEffect(() => {
    if (isTeacher || isExistingSavedSession) return
    if (scopedBookingFaculty.length === 0) return

    const currentStillValid = bookTeacher && scopedBookingFaculty.some(
      (f) => f.name.trim().toLowerCase() === bookTeacher.trim().toLowerCase()
    )
    if (!currentStillValid) {
      const primary = scopedBookingFaculty[0]
      setBookTeacher(primary.name)
      setBookTeacherId(primary.id)
    }
  }, [isTeacher, isExistingSavedSession, scopedBookingFaculty, bookTeacher])

  const currentTeacherDisplayName = isTeacher
    ? (currentUser?.full_name || teacherName || 'Current Teacher')
    : (bookTeacher || 'Assigned Teacher')

  const handleBookGradeChange = (newGrade: string) => {
    setBookGrade(newGrade)
    const cls = scopedClasses.find((c) => c.name === newGrade) || allClasses.find((c) => c.name === newGrade)
    if (cls) {
      setBookStudents((cls as any).capacity || (cls as any).strength || 36)
    }
    const matching = getSubjectsForGrade(newGrade)
    if (matching.length > 0) {
      const sub = matching[0]
      setBookSubjectCode(sub.code)
      setBookSubjectTitle(sub.title)
      setBookLabKey((sub.labId || '') as MasterRoutineItem['labKey'])
      if (!isTeacher) {
        const teacher = infraFaculty.find((f) => f.id === sub.teacherId)
        setBookTeacher(teacher ? teacher.name : (sub as any).teacherName || '')
        setBookTeacherId(teacher ? teacher.id : (sub as any).teacherId || null)
      }
    }
  }

const handleBookSubjectChange = (code: string) => {
  setBookSubjectCode(code)
  const sub = bookClassSubjects.find((s) => s.code === code) || (!isTeacher ? infraSubjects.find((s) => s.code === code) : undefined)
  if (sub) {
    setBookSubjectTitle(sub.title)
    setBookLabKey((sub.labId || '') as MasterRoutineItem['labKey'])
    if (!isTeacher) {
      const teacher = infraFaculty.find((f) => f.id === sub.teacherId)
      setBookTeacher(teacher ? teacher.name : (sub as any).teacherName || '')
      setBookTeacherId(teacher ? teacher.id : (sub as any).teacherId || null)
    }
  }
}

  // Find consecutive next session for merging
  const currentSlotIdx = (session && allPeriods.length > 0) ? allPeriods.findIndex((t) => t.id === session.slotId) : -1
  const span = session?.span || 1
  const nextSlotIdx = currentSlotIdx !== -1 ? currentSlotIdx + span : -1
  const nextSlot = (nextSlotIdx !== -1 && nextSlotIdx < allPeriods.length) ? allPeriods[nextSlotIdx] : null

  const nextSession = (session && nextSlot)
    ? allRoutines.find((r) => r.dayKey === session.dayKey && r.slotId === nextSlot.id)
    : null

  const isAlreadyMergedOrExtended = (session?.span || 1) > 1 || (session?.subjectCode.includes(' + ') ?? false)

  // Existing session state initialized directly without cascading useEffect renders
  const [totalStudents, setTotalStudents] = useState<number>(
    existingLog?.totalStudents || initialTotalStudents || session?.defaultStudents || 0
  )
  const [absentRolls, setAbsentRolls] = useState<number[]>(
    existingLog?.absentRolls || initialAbsentRolls || []
  )
  const [attendanceMode, setAttendanceMode] = useState<'counter' | 'grid'>('counter')
  const [absentCountInput, setAbsentCountInput] = useState<number>(
    existingLog?.absentStudents ?? initialAbsentCount ?? (initialAbsentRolls?.length || 0)
  )
  const [topicLearned, setTopicLearned] = useState<string>(existingLog?.topicLearned || '')
  const currentLabKey = isBookingMode ? bookLabKey : (session?.labKey || existingLog?.labId || '')
  const selectedLabKey = session?.labKey || existingLog?.labId || currentLabKey
  const selectedLab = allLabs.find((lab) => lab.id === selectedLabKey)?.name || selectedLabKey || 'Laboratory'
  const [selectedTeacher] = useState<string>(existingLog?.teacher || session?.teacher || '')
  const [skipReason, setSkipReason] = useState<string>(
    existingLog?.skipReason || 'Theory Class Conducted in Classroom'
  )

  const targetLabInfo = currentLabKey
    ? allLabs.find(
        (lab) =>
          lab.id === currentLabKey ||
          lab.name.toLowerCase() === currentLabKey.toLowerCase()
      )
    : undefined
  const isLabUnderMaintenance = targetLabInfo?.status === 'Under Maintenance'

  // Dual-facility practical state
  const [isDualLab, setIsDualLab] = useState<boolean>(Boolean(session?.isDualLab))
  const [secondaryLabKey, setSecondaryLabKey] = useState<MasterRoutineItem['labKey']>(
    (session?.secondaryLabKey || '') as MasterRoutineItem['labKey']
  )
  const [coTeacher, setCoTeacher] = useState<string>(session?.coTeacher || '')
  const isAlreadyLogged = Boolean(existingLog)

  const maintenanceLabKeys = useMemo(() => {
    const set = new Set<string>()
    infraLabs.forEach((l) => {
      if (l.status === 'Under Maintenance' || l.status === 'Inactive' || (l as any).is_active === false) {
        set.add(l.id)
        if (l.type === 'computer_lab') set.add('comp')
        if (l.type === 'physics_lab') set.add('phys')
        if (l.type === 'chemistry_lab') set.add('chem')
        if (l.code) set.add(l.code.toLowerCase())
      }
    })
    return set
  }, [infraLabs])

  const isSameCode = Boolean(nextSession && session?.subjectCode === nextSession.subjectCode)
  const isSameTitle = Boolean(nextSession && session?.subjectTitle === nextSession.subjectTitle)

  const mergedCode = nextSession
    ? (isSameCode ? session?.subjectCode : `${session?.subjectCode} + ${nextSession.subjectCode}`)
    : (session?.subjectCode || '')
  const mergedTitle = nextSession
    ? (isSameTitle ? session?.subjectTitle : `${session?.subjectTitle} & ${nextSession.subjectTitle}`)
    : (session?.subjectTitle || '')
  const [remarks, setRemarks] = useState<string>(existingLog?.remarks || '')
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)

  const { assignProxy } = useSubstitutionState()
  const { logIncident } = useIncidentState()

  // Substitution state
  const [subTeacherId, setSubTeacherId] = useState<string>(infraFaculty[0]?.id || '')
  const [subDate, setSubDate] = useState<string>(sessionDate || (session as any)?.date || getNepalDateStr())
  const [subReason, setSubReason] = useState<string>('Official Leave / Exam Duty')
  const [subError, setSubError] = useState<string | null>(null)

  const effectiveBookingDate = bookIsRecurring
    ? null
    : (sessionDate || session?.date || session?.specificDate || subDate || null)

  const occupiedLabsInSlot = useMemo(() => {
    return getOccupiedLabsInSlot(allRoutines, bookDayKey, bookSlotId, session?.id, allPeriods, effectiveBookingDate)
  }, [allRoutines, bookDayKey, bookSlotId, session?.id, allPeriods, effectiveBookingDate])

  const normSelectedLab = (bookLabKey || '').toLowerCase().trim()
  const isSelectedLabOccupied = occupiedLabsInSlot.has(normSelectedLab) ||
    (targetLabInfo?.type === 'computer_lab' && occupiedLabsInSlot.has('comp')) ||
    (targetLabInfo?.type === 'physics_lab' && occupiedLabsInSlot.has('phys')) ||
    (targetLabInfo?.type === 'chemistry_lab' && occupiedLabsInSlot.has('chem'))

  // Incident & Damage state (DB-backed categories + snap-first mobile workflow)
  const [dbIncCategories, setDbIncCategories] = useState<IssueCategoryRow[]>([])
  const [incTitle, setIncTitle] = useState<string>('')
  const [isIncTitleEdited, setIsIncTitleEdited] = useState<boolean>(false)
  const [incType, setIncType] = useState<string>('')
  const [incSeverity, setIncSeverity] = useState<'minor' | 'moderate' | 'major_critical'>('minor')
  const [incEquipment, setIncEquipment] = useState<string>('')
  const [incQuantity, setIncQuantity] = useState<number>(1)
  const [incRolls, setIncRolls] = useState<string>('')
  const [incLookedUpStudents, setIncLookedUpStudents] = useState<LookedUpStudentRoll[]>([])
  const [incMissingRolls, setIncMissingRolls] = useState<number[]>([])
  const [showIncRolls, setShowIncRolls] = useState<boolean>(false)
  const [incRemarks, setIncRemarks] = useState<string>('')
  const [incPhotos, setIncPhotos] = useState<UploadedPhoto[]>([])

  useEffect(() => {
    const cls = session?.classId || session?.grade || ''
    const raw = incRolls.trim()
    if (!cls || !raw) {
      setIncLookedUpStudents([])
      setIncMissingRolls([])
      return
    }
    let cancelled = false
    const t = setTimeout(async () => {
      try {
        const res = await lookupStudentsByRollsAction({ classIdOrName: cls, rollsInput: raw })
        if (!cancelled && res.success) {
          setIncLookedUpStudents(res.students)
          setIncMissingRolls(res.missingRolls)
        }
      } catch {}
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [session?.classId, session?.grade, incRolls])

  useEffect(() => {
    if (!session) return
    let mounted = true
    getIssueCategories({ activeOnly: true })
      .then((res) => {
        if (mounted && res.success && res.data) {
          setDbIncCategories(res.data)
        }
      })
      .catch(() => {})
    return () => {
      mounted = false
    }
  }, [session?.id])

  const scopedIncCategories = useMemo(() => {
    const targetLabId = session?.labKey || 'comp'
    return dbIncCategories.filter((cat) => {
      const ch = cat.channel || 'student_terminal'
      if (ch !== 'lab_incident' && ch !== 'both') return false
      const targets = Array.isArray(cat.target_labs) && cat.target_labs.length > 0 ? cat.target_labs : ['all']
      return targets.includes('all') || targets.includes(targetLabId)
    })
  }, [dbIncCategories, session?.labKey])

  const selectedIncCatObj = useMemo(
    () => scopedIncCategories.find((c) => c.name === incType) || scopedIncCategories[0] || null,
    [scopedIncCategories, incType]
  )

  useEffect(() => {
    if (scopedIncCategories.length === 0) return
    if (!scopedIncCategories.some((c) => c.name === incType)) {
      const first = scopedIncCategories[0]
      setIncType(first.name)
      const sev = first.default_severity
      setIncSeverity(sev === 'critical' ? 'major_critical' : sev === 'high' || sev === 'medium' ? 'moderate' : 'minor')
    }
  }, [scopedIncCategories, incType])

  useEffect(() => {
    if (isIncTitleEdited) return
    const catLabel = (incType || selectedIncCatObj?.name || '').trim()
    if (incEquipment.trim() && catLabel) {
      setIncTitle(incEquipment.trim() + ' — ' + catLabel)
    } else if (catLabel) {
      setIncTitle(catLabel)
    }
  }, [incEquipment, incType, selectedIncCatObj, isIncTitleEdited])

  const effectiveAbsentCount =
    attendanceMode === 'grid'
      ? absentRolls.length
      : Math.max(0, Math.min(totalStudents, absentCountInput))
  const presentStudents = Math.min(totalStudents, Math.max(0, totalStudents - effectiveAbsentCount))
  const attendancePercent =
    totalStudents > 0
      ? Math.min(100, Math.max(0, Math.round((presentStudents / totalStudents) * 100)))
      : 0

  const toggleRollNumber = (roll: number) => {
    setAbsentRolls((prev) =>
      prev.includes(roll) ? prev.filter((r) => r !== roll) : [...prev, roll]
    )
  }

  const handleActionSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return
    setIsSubmitting(true)
    setSubError(null)

    if (activeTab === 'book') {
      if (!allLabs.some((lab) => lab.id === bookLabKey)) {
        setSubError('Select a configured facility before saving this timetable slot.')
        setIsSubmitting(false)
        return
      }

      if (isDualLab && !allLabs.some((lab) => lab.id === secondaryLabKey)) {
        setSubError('Select a configured secondary facility before saving this timetable slot.')
        setIsSubmitting(false)
        return
      }

      const normPrimary = String(bookLabKey || '').toLowerCase().trim()
      const normSecondary = isDualLab ? String(secondaryLabKey || '').toLowerCase().trim() : null

      if (isLabUnderMaintenance || maintenanceLabKeys.has(bookLabKey)) {
        setSubError(`Cannot book slot: "${targetLabInfo?.name || 'Selected laboratory'}" is currently Under Maintenance.`)
        setIsSubmitting(false)
        return
      }

      if (isDualLab && maintenanceLabKeys.has(secondaryLabKey)) {
        setSubError('Secondary facility unavailable: The selected secondary laboratory is currently Under Maintenance.')
        setIsSubmitting(false)
        return
      }

      if (isDualLab && normPrimary === normSecondary) {
        setSubError('Primary and secondary laboratories cannot be the same facility.')
        setIsSubmitting(false)
        return
      }

      let effectiveSpecificDate = bookIsRecurring
        ? null
        : (sessionDate || session?.date || session?.specificDate || subDate || null)

      // Align specific date with selected bookDayKey within the target week
      if (effectiveSpecificDate && !bookIsRecurring) {
        try {
          const d = new Date(effectiveSpecificDate)
          const dayMap: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 }
          const targetDayIndex = dayMap[bookDayKey]
          if (targetDayIndex !== undefined) {
            const currentDayIndex = d.getDay()
            const diffDays = targetDayIndex - currentDayIndex
            if (diffDays !== 0) {
              d.setDate(d.getDate() + diffDays)
              effectiveSpecificDate = d.toISOString().split('T')[0]
            }
          }
        } catch {}
      }
      const cleanReqDate = effectiveSpecificDate ? effectiveSpecificDate.split('T')[0] : null

      // Hard Collision Prevention on Single & Dual-Lab Facility Booking
      const bookStartIdx = allPeriods.findIndex((t) => t.id === bookSlotId)
      const bookEndIdx = bookStartIdx + bookSpan

      const hasRoomConflict = allRoutines.some((s) => {
        if (session?.id && s.id === session.id) return false
        if (s.dayKey !== bookDayKey) return false
        if (s.isSkipped || s.status === 'skipped' || s.status === 'rejected') return false

        // Date specificity checks
        const sDate = s.specificDate ? s.specificDate.split('T')[0] : (s.date ? s.date.split('T')[0] : null)
        if (cleanReqDate && sDate && cleanReqDate !== sDate) return false
        if (!cleanReqDate && sDate) return false

        const sStartIdx = allPeriods.findIndex((t) => t.id === s.slotId)
        if (sStartIdx === -1) return false
        const sEndIdx = sStartIdx + (s.span || 1)
        const overlaps = bookStartIdx < sEndIdx && bookEndIdx > sStartIdx
        if (!overlaps) return false

        const sPrimary = (s.labKey || '').toLowerCase().trim()
        const sSecondary = s.isDualLab && s.secondaryLabKey ? s.secondaryLabKey.toLowerCase().trim() : null

        // Conflict if another session uses our primary lab
        if (sPrimary === normPrimary || sSecondary === normPrimary) return true

        // Conflict if another session uses our secondary lab
        if (isDualLab && normSecondary && (sPrimary === normSecondary || sSecondary === normSecondary)) return true

        return false
      })

      if (isSelectedLabOccupied || hasRoomConflict) {
        setSubError(`Facility conflict: "${targetLabInfo?.name || 'Selected laboratory'}" is already reserved for another scheduled session during this period.`)
        setIsSubmitting(false)
        return
      }

      if (isTeacher) {
        const matchedAssignedSub = bookClassSubjects.find(
          (s) => s.code.trim().toLowerCase() === bookSubjectCode.trim().toLowerCase()
        )
        if (!bookSubjectCode || !matchedAssignedSub) {
          setSubError('Authorization denied: You can only request or book lab sessions for subjects assigned to you.')
          setIsSubmitting(false)
          return
        }
      }

      const assignedTeacher = isTeacher ? (currentUser?.full_name || 'Subject Teacher') : bookTeacher
      const resolvedTeacherId = isTeacher
        ? (currentUser?.id || null)
        : (bookTeacherId || infraFaculty.find((f) => f.name === assignedTeacher)?.id || null)
      const resolvedClassSubjectId = session?.classSubjectId || (bookClassSubjects.find((s) => s.code === bookSubjectCode) as any)?.id || null
      if (isTeacherBusyInSlot(allRoutines, bookDayKey, bookSlotId, assignedTeacher, session?.id, cleanReqDate)) {
        setSubError(`Teacher conflict: ${assignedTeacher} is already assigned to another practical session in this period.`)
        setIsSubmitting(false)
        return
      }

      if (isDualLab && coTeacher && coTeacher !== assignedTeacher && isTeacherBusyInSlot(allRoutines, bookDayKey, bookSlotId, coTeacher, session?.id, cleanReqDate)) {
        setSubError(`Co-teacher conflict: ${coTeacher} is already assigned to another practical session in this period.`)
        setIsSubmitting(false)
        return
      }
      const dayObj = DAYS.find((d) => d.id === bookDayKey)
      const slotObj = allPeriods.find((s) => s.id === bookSlotId)
      const labObj = allLabs.find((l) => l.id === bookLabKey)
      if (!labObj) {
        setSubError('Select a configured facility before saving this timetable slot.')
        setIsSubmitting(false)
        return
      }

      const labCategory = labObj?.type
        ? labObj.type.replace(/_lab$/, '').replace(/_/g, ' ')
        : 'General'

      const dotColor =
        labObj?.type === 'computer_lab'
          ? 'bg-indigo-500'
          : labObj?.type === 'physics_lab'
          ? 'bg-cyan-500'
          : labObj?.type === 'chemistry_lab'
          ? 'bg-rose-500'
          : labObj?.type === 'biology_lab'
          ? 'bg-emerald-500'
          : 'bg-zinc-500'

      const accentColor =
        labObj?.type === 'computer_lab'
          ? 'border-l-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20 text-zinc-950 dark:text-white'
          : labObj?.type === 'physics_lab'
          ? 'border-l-cyan-500 bg-cyan-50/50 dark:bg-cyan-950/20 text-zinc-950 dark:text-white'
          : labObj?.type === 'chemistry_lab'
          ? 'border-l-rose-500 bg-rose-50/50 dark:bg-rose-950/20 text-zinc-950 dark:text-white'
          : labObj?.type === 'biology_lab'
          ? 'border-l-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 text-zinc-950 dark:text-white'
          : 'border-l-zinc-500 bg-zinc-50/50 dark:bg-zinc-950/20 text-zinc-950 dark:text-white'

      const badgeColor =
        labObj?.type === 'computer_lab'
          ? 'bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200 border-indigo-200 dark:border-indigo-700'
          : labObj?.type === 'physics_lab'
          ? 'bg-cyan-100 dark:bg-cyan-900/60 text-cyan-800 dark:text-cyan-200 border-cyan-200 dark:border-cyan-700'
          : labObj?.type === 'chemistry_lab'
          ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-700'
          : labObj?.type === 'biology_lab'
          ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-700'
          : 'bg-zinc-100 dark:bg-zinc-900/60 text-zinc-800 dark:text-zinc-200 border-zinc-200 dark:border-zinc-700'

      const effectiveSpan = bookSpan || 1
      const combinedTimeSlot = (effectiveSpan > 1 && bookSlotId)
        ? computeCombinedTimeRange(bookSlotId, effectiveSpan, allPeriods)
        : (slotObj?.label || '')

      const secondaryLabObj = isDualLab
        ? allLabs.find((lab) => lab.id === secondaryLabKey)
        : undefined

      const newSessionItem: MasterRoutineItem = {
        id: (session?.id && !session.id.startsWith('adhoc-'))
          ? session.id
          : `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        day: dayObj?.label || 'Monday',
        dayKey: bookDayKey,
        timeSlot: combinedTimeSlot,
        slotId: bookSlotId,
        span: effectiveSpan,
        subjectCode: bookSubjectCode,
        subjectTitle: bookSubjectTitle,
        grade: bookGrade,
        gradeKey: ('class-' + (bookGrade.replace(/\D/g, '') || '12')) as MasterRoutineItem['gradeKey'],
        teacher: assignedTeacher,
        teacherId: resolvedTeacherId,
        classSubjectId: resolvedClassSubjectId || null,
        specificDate: effectiveSpecificDate,
        date: effectiveSpecificDate || undefined,
        isAdHoc: !bookIsRecurring,
        lab: labObj.name as MasterRoutineItem['lab'],
        labKey: bookLabKey,
        secondaryLab: isDualLab ? secondaryLabObj?.name : undefined,
        secondaryLabKey: isDualLab ? secondaryLabKey : undefined,
        isDualLab: isDualLab,
        coTeacher: isDualLab ? (coTeacher.trim() || assignedTeacher) : undefined,
        defaultStudents: bookStudents,
        category: labCategory,
        dotColor,
        badgeColor,
        accentColor,
        status: isTeacher ? 'requested' : 'confirmed',
        requestedBy: isTeacher ? (currentUser?.full_name || 'Subject Teacher') : undefined,
      }

      if (session?.id && !session.id.startsWith('adhoc-') && onUpdateSession) {
        onUpdateSession(session.id, newSessionItem)
        if (onSuccess) {
          onSuccess(`Practical session updated successfully for ${dayObj?.label}!`)
        }
        onClose()
        return
      } else if (onAddSession) {
        const res: any = await onAddSession(newSessionItem)
        if (res && res.success === false) {
          setSubError(res.error || 'Failed to submit slot booking request.')
          setIsSubmitting(false)
          return
        }
        if (onSuccess) {
          if (isTeacher) {
            onSuccess(`Practical slot booking request submitted for ${dayObj?.label} (${assignedTeacher})!`)
          } else if (!bookIsRecurring) {
            onSuccess(`One-time practical reservation booked for ${effectiveSpecificDate || dayObj?.label}!`)
          } else {
            onSuccess(`Master weekly recurring practical session booked for ${dayObj?.label}!`)
          }
        }
        onClose()
        return
      }
      onClose()
      return
    }

    if (!session) return

    if (activeTab === 'delete') {
      if (isTeacher) {
        setSubError('Subject Teachers are not authorized to delete scheduled sessions.')
        setIsSubmitting(false)
        return
      }
      if (onDeleteSession) {
        onDeleteSession(session.id)
        if (onSuccess) onSuccess('Schedule slot removed.')
        onClose()
        return
      }
    } else if (activeTab === 'merge') {
      if (isAlreadyMergedOrExtended && onUnmergeSession) {
        onUnmergeSession(session.id)
        if (onSuccess) onSuccess('Session split back into separate slots.')
      } else if (onMergeSession) {
        const finalCode =
          mergedCode ||
          (nextSession
            ? isSameCode
              ? session.subjectCode
              : `${session.subjectCode} + ${nextSession.subjectCode}`
            : session.subjectCode)
        const finalTitle =
          mergedTitle ||
          (nextSession
            ? isSameTitle
              ? session.subjectTitle
              : `${session.subjectTitle} & ${nextSession.subjectTitle}`
            : `${session.subjectTitle} (Extended Block)`)

        if (nextSession) {
          const combinedGrade = session.grade === nextSession.grade ? session.grade : `${session.grade} & ${nextSession.grade}`
          const combinedTeacher = session.teacher === nextSession.teacher ? session.teacher : `${session.teacher} & ${nextSession.teacher}`
          onMergeSession(session.id, nextSession.id, finalCode, finalTitle, combinedGrade, combinedTeacher)
          if (onSuccess) onSuccess(`Merged ${session.subjectCode} with ${nextSession.subjectCode}!`)
        } else {
          onMergeSession(session.id, undefined, finalCode, finalTitle)
          if (onSuccess) onSuccess(`Extended ${session.subjectCode} duration!`)
        }
      }
      onClose()
    } else if (activeTab === 'log') {
      if (isHoliday) {
        setSubError(`Session logging is locked: Today is an official institutional holiday (${holidayItem?.name || 'Academic Recess'}). Practicals are automatically cancelled and no logs can be created.`)
        setIsSubmitting(false)
        return
      }

      if (!topicLearned.trim()) {
        setSubError('Please specify the Practical Topic / What Was Learned before saving the practical record.')
        setIsSubmitting(false)
        return
      }
      if (totalStudents < 1) {
        setSubError('Enter the actual student count before saving the practical record.')
        setIsSubmitting(false)
        return
      }

      const sanitizedRolls = Array.from(
        new Set(
          absentRolls
            .map((r) => (typeof r === 'number' ? r : parseInt(String(r), 10)))
            .filter((n) => Number.isFinite(n) && n > 0)
        )
      ).sort((a, b) => a - b)

      const safeTotal = Math.max(1, totalStudents)
      const safeAbsent = Math.max(0, Math.min(safeTotal, effectiveAbsentCount))
      const safePresent = Math.max(0, Math.min(safeTotal, safeTotal - safeAbsent))

      const effectiveSessionDate = sessionDate || (session as any)?.date || subDate || getNepalDateStr()

      const logRecord: any = {
        id: existingLog?.id,
        sessionId: session.id,
        date: effectiveSessionDate,
        dayKey: session.dayKey,
        slotId: session.slotId,
        timeSlot: session.timeSlot,
        subjectCode: session.subjectCode,
        subjectTitle: session.subjectTitle,
        grade: session.grade,
        teacher: selectedTeacher || session.teacher,
        lab: session.isDualLab ? `${selectedLab} + ${session.secondaryLab || 'Secondary Lab'}` : selectedLab,
        status: 'conducted' as const,
        topicLearned: topicLearned.trim(),
        totalStudents: safeTotal,
        presentStudents: safePresent,
        absentStudents: safeAbsent,
        absentRolls: sanitizedRolls,
        remarks: session.isDualLab
          ? (remarks ? `${remarks} • Multi-lab practical in ${session.lab} and ${session.secondaryLab || 'Secondary Lab'}.` : `Multi-lab practical in ${session.lab} and ${session.secondaryLab || 'Secondary Lab'}.`)
          : remarks,
      }

      const effectiveSeating = seatingSnapshot || (session as any)?.seatingSnapshot || (session as any)?.seating_snapshot
      if (effectiveSeating) {
        logRecord.seatingSnapshot = effectiveSeating
        logRecord.seating_snapshot = effectiveSeating
      }

      try {
        if (onSaveLog) {
          await onSaveLog(logRecord)
        } else {
          // Fallback server action persistence only if onSaveLog is not provided
          const res = await createPracticalLog({
            schedule_id: session.id,
            lab_id: session.labKey || '',
            teacher_id: selectedTeacher || session.teacher,
            date: effectiveSessionDate,
            period_label: session.timeSlot,
            subject_name: session.subjectTitle?.toLowerCase().startsWith(session.subjectCode.toLowerCase())
              ? session.subjectTitle
              : `${session.subjectCode} - ${session.subjectTitle}`,
            batch_group: session.grade,
            practical_title: topicLearned.trim(),
            total_students: safeTotal,
            present_students: safePresent,
            absent_students: safeAbsent,
            remarks,
            status: 'conducted',
            topic_learned: topicLearned.trim(),
            seating_snapshot: effectiveSeating,
          })
          if (!res.success) {
            setSubError(res.error || 'Failed to save practical record.')
            setIsSubmitting(false)
            return
          }
        }

        onClose()
        if (onSuccess) onSuccess(existingLog ? 'Practical record updated successfully.' : 'Practical log recorded successfully.')
      } catch (err: any) {
        setSubError(err.message || 'Error occurred while saving practical record.')
      } finally {
        setIsSubmitting(false)
      }
      return
    } else if (activeTab === 'skip') {
      if (isHoliday) {
        setSubError(`Sessions on institutional holidays cannot be marked as skipped. They are automatically cancelled due to academic recess.`)
        setIsSubmitting(false)
        return
      }

      if (!isOwnSession) {
        setSubError(`Subject Teachers can only skip their own assigned sessions. This session belongs to ${session.teacher}.`)
        setIsSubmitting(false)
        return
      }

      try {
        const finalSkipReason = skipReason + (remarks ? ` - ${remarks}` : '')
        if (onSkipSession) {
          await onSkipSession(session.id, finalSkipReason)
        }

        if (onSaveLog) {
          const effectiveSkipDate = sessionDate || (session as any)?.date || subDate || getNepalDateStr()
          await onSaveLog({
            id: existingLog?.id,
            sessionId: session.id,
            date: effectiveSkipDate,
            dayKey: session.dayKey,
            slotId: session.slotId,
            timeSlot: session.timeSlot,
            subjectCode: session.subjectCode,
            subjectTitle: session.subjectTitle,
            grade: session.grade,
            teacher: selectedTeacher || session.teacher,
            lab: selectedLab,
            status: 'skipped',
            skipReason,
            remarks,
            totalStudents: 0,
            presentStudents: 0,
            absentStudents: 0,
          })
        }
        onClose()
        if (onSuccess) onSuccess(`Session marked as skipped: ${skipReason}`)
      } catch (err: any) {
        setSubError(err.message || 'Error marking session as skipped.')
      } finally {
        setIsSubmitting(false)
      }
      return
    } else if (activeTab === 'substitute' && session) {
      const subFacultyObj = infraFaculty.find((f) => f.id === subTeacherId)
      const res = await assignProxy({
        schedule_id: session.id,
        date: subDate,
        slot_id: session.slotId,
        lab_id: session.labKey || 'comp',
        original_teacher_id: session.teacher,
        original_teacher_name: session.teacher,
        substitute_teacher_id: subTeacherId,
        substitute_teacher_name: subFacultyObj ? subFacultyObj.name : subTeacherId,
        reason: subReason,
      })

      if (!res.success) {
        setSubError(res.error || 'Failed to assign proxy teacher')
        setIsSubmitting(false)
        return
      }

      onClose()
      if (onSuccess) onSuccess(`Proxy teacher assigned: ${subFacultyObj?.name} for ${session.teacher}`)
    } else if (activeTab === 'incident' && session) {
      const effectiveIncDate = sessionDate || (session as any)?.date || subDate || getNepalDateStr()
      const activeIncCat = incType || selectedIncCatObj?.name || 'General Equipment Damage'
      const primaryIncPhoto = incPhotos.length > 0 ? (incPhotos[0].dataUrl || incPhotos[0].previewUrl) : undefined
      const autoIncCircumstances =
        incRemarks.trim() ||
        'Reported ' +
          activeIncCat.toLowerCase() +
          (incEquipment.trim() ? ' on ' + incEquipment.trim() : '') +
          ' during ' +
          session.timeSlot +
          ' (' +
          session.grade +
          ').'

      await logIncident({
        lab_id: session.labKey || 'comp',
        schedule_id: session.id,
        date: effectiveIncDate,
        session_label: `${session.timeSlot} (${session.grade})`,
        subject_name: session.subjectTitle?.toLowerCase().startsWith(session.subjectCode.toLowerCase())
          ? session.subjectTitle
          : `${session.subjectCode} - ${session.subjectTitle}`,
        subject_teacher_name: selectedTeacher || session.teacher,
        class_id: session.classId || null,
        batch_name: session.grade,
        involved_students: incLookedUpStudents.length > 0 ? incLookedUpStudents : undefined,
        title: incTitle.trim() || (incEquipment.trim() ? incEquipment.trim() + ' — ' + activeIncCat : activeIncCat + ' (' + session.lab + ')'),
        circumstances: autoIncCircumstances,
        photo_url: primaryIncPhoto,
        incident_type: activeIncCat as any,
        severity: incSeverity,
        equipment_name: incEquipment.trim() || 'Laboratory Equipment',
        quantity: 1,
        student_rolls: incRolls.trim() || undefined,
        resolution_notes: incRemarks.trim() || undefined,
        reported_by: selectedTeacher || session.teacher,
      })

      onClose()
      if (onSuccess) onSuccess('Incident reported. Alerts dispatched to Admin, Lab In-Charge & HOD.')
    }
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150 select-none">
      <div className="relative w-full max-w-2xl sm:max-w-3xl max-h-[calc(100dvh-2rem)] h-[min(calc(100dvh-2rem),780px)] sm:min-h-[520px] bg-white dark:bg-zinc-950 rounded-2xl sm:rounded-3xl shadow-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden flex flex-col my-auto">
        {/* Header Bar (Firmly pinned at top with shrink-0) */}
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/80 dark:bg-zinc-900/60">
          <div className="flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <h3 className="text-sm font-heading font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              {isBookingMode ? 'Schedule Practical Laboratory Slot' : 'Practical Session Operations'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Maintenance Warning Banner */}
        {isLabUnderMaintenance && (
          <div className="shrink-0 mx-6 mt-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 flex items-start gap-2.5 text-xs font-sans">
            <Wrench className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold">Notice: Laboratory Under Scheduled Maintenance</p>
              <p className="text-[11px] text-amber-700 dark:text-amber-300/90 leading-relaxed">
                {targetLabInfo?.name || 'This laboratory'} is currently designated as Under Maintenance. Practical session booking and routine execution are restricted until servicing is completed.
              </p>
            </div>
          </div>
        )}

        {/* 📋 Pending Slot Booking Review Banner */}
        {session?.status === 'requested' && (
          <div className="shrink-0 mx-6 mt-3 p-3.5 rounded-2xl bg-amber-500/10 dark:bg-amber-950/30 border border-amber-500/30 text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-sans">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                <Clock className="h-4 w-4" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs">Slot Booking Request Pending Review</span>
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300">
                    Awaiting Approval
                  </span>
                </div>
                <p className="text-[11px] text-amber-700 dark:text-amber-300/90 truncate">
                  Requested by <strong>{session.requestedBy || session.teacher}</strong> for {session.subjectTitle} ({session.grade}) on {session.day} ({sessionDate || session?.specificDate || session?.date || 'Single Session'}), Period {session.timeSlot}.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!isTeacher && onApproveSession && (
                <Button
                  size="sm"
                  type="button"
                  onClick={async () => {
                    await onApproveSession(session.id)
                    if (onSuccess) onSuccess(`Slot booking approved for ${session.requestedBy || session.teacher}!`)
                    onClose()
                  }}
                  className="h-8 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs gap-1.5 shadow-xs cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Approve Slot</span>
                </Button>
              )}

              {!isTeacher && onRejectSession && (
                <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onClose()
                    onRejectSession(session.id)
                  }}
                  className="h-8 px-3 border-rose-300 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold text-xs gap-1.5 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Decline</span>
                </Button>
              )}

              {isTeacher && isOwnSession && onDeleteSession && (
                <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onDeleteSession(session.id)
                    if (onSuccess) onSuccess('Slot booking request canceled.')
                    onClose()
                  }}
                  className="h-8 px-3 border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 font-semibold text-xs gap-1.5 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Cancel Request</span>
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Tab Navigation (Only shown for existing scheduled sessions) */}
        {!isBookingMode && (
          <div className="shrink-0 flex flex-wrap items-center gap-1.5 p-2 bg-zinc-100/70 dark:bg-zinc-900 border-b border-zinc-200/80 dark:border-zinc-800 text-[11px] font-sans">
            <button
              type="button"
              onClick={() => setActiveTab('log')}
              className={`flex-1 min-w-[84px] sm:min-w-0 py-1.5 px-2 rounded-lg font-semibold transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                activeTab === 'log'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{existingLog ? 'Edit Log' : 'Log Attendance'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('skip')}
              className={`flex-1 min-w-[84px] sm:min-w-0 py-1.5 px-2 rounded-lg font-semibold transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                activeTab === 'skip'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60'
              }`}
            >
              <AlertCircle className="h-3.5 w-3.5" />
              <span>Skip</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('merge')}
              className={`flex-1 min-w-[84px] sm:min-w-0 py-1.5 px-2 rounded-lg font-semibold transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                activeTab === 'merge'
                  ? isAlreadyMergedOrExtended
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'bg-indigo-600 text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60'
              }`}
            >
              {isAlreadyMergedOrExtended ? (
                <>
                  <Split className="h-3.5 w-3.5" />
                  <span>Split</span>
                </>
              ) : nextSession ? (
                <>
                  <Merge className="h-3.5 w-3.5" />
                  <span>Merge</span>
                </>
              ) : (
                <>
                  <Clock className="h-3.5 w-3.5" />
                  <span>Extend</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('substitute')}
              className={`flex-1 min-w-[84px] sm:min-w-0 py-1.5 px-2 rounded-lg font-semibold transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                activeTab === 'substitute'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60'
              }`}
            >
              <UserCheck className="h-3 w-3" />
              <span>Substitute</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('incident')}
              className={`flex-1 min-w-[84px] sm:min-w-0 py-1.5 px-2 rounded-lg font-semibold transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                activeTab === 'incident'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60'
              }`}
            >
              <AlertTriangle className="h-3 w-3" />
              <span>Damage</span>
            </button>

            {/* Modify / Reallocate Tab for Scheduled Sessions */}
            <button
              type="button"
              onClick={() => setActiveTab('book')}
              className={`flex-1 min-w-[76px] sm:flex-initial sm:min-w-0 py-1.5 px-2 rounded-lg font-semibold transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                activeTab === 'book'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60'
              }`}
            >
              <Pencil className="h-3 w-3" />
              <span>Modify</span>
            </button>

            {/* Delete Tab Hidden for Teachers */}
            {!isTeacher && (
              <button
                type="button"
                onClick={() => setActiveTab('delete')}
                className={`flex-1 min-w-[76px] sm:flex-initial sm:min-w-0 py-1.5 px-2 rounded-lg font-semibold transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                  activeTab === 'delete'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                }`}
              >
                <Trash2 className="h-3 w-3" />
                <span>Delete</span>
              </button>
            )}
          </div>
        )}

        {/* Modal Body Form */}
        <form onSubmit={handleActionSubmit} noValidate className="flex flex-col flex-1 min-h-0 overflow-hidden">
          {/* Scrollable Form Body */}
          <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1 min-h-0 font-sans">
            {subError && (
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2.5 animate-in fade-in duration-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span className="font-semibold">{subError}</span>
              </div>
            )}

            {/* A. NEW BOOKING FORM */}
            {activeTab === 'book' && (
              <div className="space-y-4 animate-in fade-in duration-150">
                <div className="p-3.5 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/25 border border-indigo-200/60 dark:border-indigo-800/40 text-xs font-sans flex items-center gap-2.5">
                  <CalendarPlus className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span className="text-zinc-700 dark:text-zinc-300 font-medium">
                    Book and allocate a new practical laboratory session for the academic routine.
                  </span>
                </div>

                {/* Session Cadence: One-Time vs Master Recurring */}
                <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/40 space-y-2 font-sans">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5 font-sans">
                      <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                      <span>Booking Cadence</span>
                    </label>
                    {isTeacher ? (
                      <Badge className="text-[10px] bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 font-sans">
                        Single Date Only
                      </Badge>
                    ) : (
                      <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500">
                        {bookIsRecurring ? 'RECURRING' : 'DATE-SPECIFIC'}
                      </span>
                    )}
                  </div>

                  <div className={`grid ${isTeacher ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'} gap-2 font-sans`}>
                    <button
                      type="button"
                      onClick={() => setBookIsRecurring(false)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-0.5 ${
                        !bookIsRecurring
                          ? 'bg-indigo-50/90 dark:bg-indigo-950/50 border-indigo-500/80 ring-1 ring-indigo-500/40 text-indigo-950 dark:text-indigo-100 shadow-xs'
                          : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">One-Time Reservation</span>
                        {!bookIsRecurring && <span className="h-2 w-2 rounded-full bg-indigo-500" />}
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {sessionDate || (session as any)?.date || subDate ? `For ${sessionDate || (session as any)?.date || subDate} only` : 'Only for selected calendar date'} (does not recur weekly)
                      </p>
                    </button>

                    {!isTeacher && (
                      <button
                        type="button"
                        onClick={() => setBookIsRecurring(true)}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-0.5 ${
                          bookIsRecurring
                            ? 'bg-indigo-50/90 dark:bg-indigo-950/50 border-indigo-500/80 ring-1 ring-indigo-500/40 text-indigo-950 dark:text-indigo-100 shadow-xs'
                            : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">Master Weekly Routine</span>
                          {bookIsRecurring && <span className="h-2 w-2 rounded-full bg-indigo-500" />}
                        </div>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          Permanent schedule repeating every week
                        </p>
                      </button>
                    )}
                  </div>
                </div>

                {/* 1. Schedule Timing Row (Day, Period, Duration in a compact 3-column strip) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="space-y-1.5 font-sans">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                      <span>Day of Week</span>
                      <span className="text-rose-500 font-bold">*</span>
                    </label>
                    <Select
                      value={bookDayKey}
                      onChange={(e) => setBookDayKey(e.target.value as DayKey)}
                      className="h-10 text-sm font-medium font-sans"
                    >
                      {DAYS.filter((d) => !d.isWeekend).map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.label} ({d.nepaliName})
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1.5 font-sans">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                      <span>Period Slot</span>
                      <span className="text-rose-500 font-bold">*</span>
                    </label>
                    <Select
                      value={bookSlotId}
                      onChange={(e) => setBookSlotId(e.target.value)}
                      className="h-10 text-sm font-medium font-sans"
                    >
                      {allPeriods.map((slot) => (
                        <option key={slot.id} value={slot.id}>
                          {slot.name} ({slot.label})
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1.5 font-sans">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                      <span>Slot Duration</span>
                    </label>
                    <Select
                      value={bookSpan.toString()}
                      onChange={(e) => setBookSpan(parseInt(e.target.value) || 1)}
                      className="h-10 text-sm font-medium font-sans"
                    >
                      <option value="1">1 Period (45-50 min)</option>
                      <option value="2">2 Periods (90 min Block)</option>
                    </Select>
                  </div>
                </div>

                {/* 2. Academic Curriculum (Class & Subject) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5 font-sans">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                      <span>Class / Batch</span>
                      <span className="text-rose-500 font-bold">*</span>
                    </label>
                    <Select
                      value={bookGrade}
                      onChange={(e) => handleBookGradeChange(e.target.value)}
                      className="h-10 text-sm font-medium font-sans"
                    >
                      {scopedClasses.map((c: any) => (
                        <option key={c.id} value={c.name}>
                          {formatClassBatchLabel(c)}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1.5 font-sans">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                      <span>Subject Curriculum</span>
                      <span className="text-rose-500 font-bold">*</span>
                    </label>
                    <Select
                      value={bookSubjectCode}
                      onChange={(e) => handleBookSubjectChange(e.target.value)}
                      className="h-10 text-sm font-medium font-sans"
                    >
                      {bookClassSubjects.map((s) => (
                        <option key={s.classSubjectId || s.code} value={s.code}>
                          {s.code} — {s.title}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                {/* 3. Primary Laboratory & Faculty Assignment */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5 font-sans">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                        <span>Primary Laboratory</span>
                        <span className="text-rose-500 font-bold">*</span>
                      </label>
                      <span className="text-[10px] font-medium text-zinc-400 dark:text-zinc-500 font-sans">
                        Auto-paired
                      </span>
                    </div>
                    <Select
                      value={bookLabKey}
                      onChange={(e) => setBookLabKey(e.target.value as MasterRoutineItem['labKey'])}
                      className="h-10 text-sm font-medium font-sans"
                    >
                      {allLabs.map((lab: any) => {
                        const normLabId = (lab.id || '').toLowerCase().trim()
                        const isOcc = occupiedLabsInSlot.has(normLabId) ||
                          (lab.type === 'computer_lab' && occupiedLabsInSlot.has('comp')) ||
                          (lab.type === 'physics_lab' && occupiedLabsInSlot.has('phys')) ||
                          (lab.type === 'chemistry_lab' && occupiedLabsInSlot.has('chem'))
                        const isMaint = maintenanceLabKeys.has(lab.id) ||
                          (lab.type === 'computer_lab' && maintenanceLabKeys.has('comp')) ||
                          (lab.type === 'physics_lab' && maintenanceLabKeys.has('phys')) ||
                          (lab.type === 'chemistry_lab' && maintenanceLabKeys.has('chem'))
                        return (
                          <option
                            key={lab.id}
                            value={lab.id}
                            disabled={isOcc || isMaint}
                          >
                            {lab.name} {isMaint ? '• [UNDER MAINTENANCE]' : isOcc ? '• [OCCUPIED IN THIS PERIOD]' : ''}
                          </option>
                        )
                      })}
                    </Select>
                    {isSelectedLabOccupied && (
                      <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        <span>
                          <strong>{targetLabInfo?.name || 'Selected laboratory'}</strong> is already occupied in Period {bookSlotId.toUpperCase()} on {DAYS.find((d) => d.id === bookDayKey)?.label || bookDayKey}. Please choose an unoccupied laboratory or another period.
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5 font-sans">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                        <span>Instructor</span>
                        <span className="text-rose-500 font-bold">*</span>
                      </label>
                      <span className="text-[10px] font-medium text-zinc-400 dark:text-zinc-500 font-sans">
                        {isTeacher ? 'Self-assigned' : 'Auto-paired'}
                      </span>
                    </div>
                    {isTeacher ? (
                      <div className="h-10 px-3.5 bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-sans text-zinc-900 dark:text-zinc-100 flex items-center justify-between">
                        <span className="font-semibold truncate">{teacherName || 'Assigned Faculty'}</span>
                        <Badge className="text-[9px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 shrink-0">
                          Current User
                        </Badge>
                      </div>
                    ) : (
                      <Select
                        value={bookTeacher}
                        onChange={(e) => {
                          const val = e.target.value
                          setBookTeacher(val)
                          const fac = scopedBookingFaculty.find((f) => f.name === val) || infraFaculty.find((f) => f.name === val)
                          setBookTeacherId(fac ? fac.id : null)
                        }}
                        className="h-10 text-sm font-medium font-sans"
                      >
                        {scopedBookingFaculty.map((f) => (
                          <option key={f.id} value={f.name}>
                            {f.name} ({f.role || 'Faculty'}){!hasAssignedSubjectFaculty ? ' • Unmapped' : ''}
                          </option>
                        ))}
                      </Select>
                    )}
                  </div>
                </div>

                {/* 4. Multi-Lab Facility Practical Section */}
                <div className="rounded-xl border border-zinc-200/90 dark:border-zinc-800/90 bg-zinc-50/70 dark:bg-zinc-900/50 p-3.5 space-y-3 font-sans">
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="dual-lab-toggle"
                      className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-2 cursor-pointer"
                    >
                      <Building2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span>Multi-Lab Facility Practical</span>
                      <span
                        title="Single class conducting a practical session across two or more laboratories simultaneously (e.g. Class 9 FCA utilizing both Computer Lab & Physics Lab for hardware verification, while other laboratories remain open for separate classes)."
                        className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-help"
                      >
                        <Info className="h-3.5 w-3.5" />
                      </span>
                    </label>
                    <input
                      id="dual-lab-toggle"
                      type="checkbox"
                      checked={isDualLab}
                      onChange={(e) => {
                        const checked = e.target.checked
                        setIsDualLab(checked)
                        if (checked && secondaryLabKey === bookLabKey) {
                          const alternative = allLabs.find((l: any) => l.id !== bookLabKey && !occupiedLabsInSlot.has(l.id) && !maintenanceLabKeys.has(l.id))
                          if (alternative) {
                            setSecondaryLabKey(alternative.id as MasterRoutineItem['labKey'])
                          }
                        }
                      }}
                      className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-700 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                  </div>

                  {isDualLab && (
                    <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-2 gap-3.5 animate-in fade-in duration-150">
                      <div className="space-y-1.5 font-sans">
                        <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                          <span>Secondary Laboratory</span>
                          <span className="text-rose-500 font-bold">*</span>
                        </label>
                        <Select
                          value={secondaryLabKey}
                          onChange={(e) => setSecondaryLabKey(e.target.value as MasterRoutineItem['labKey'])}
                          className="h-10 text-sm font-medium font-sans"
                        >
                          {allLabs.map((lab: any) => {
                            const isPrimary = lab.id === bookLabKey
                            const isOcc = occupiedLabsInSlot.has(lab.id) ||
                              occupiedLabsInSlot.has(lab.code?.toLowerCase()) ||
                              (lab.type === 'computer_lab' && occupiedLabsInSlot.has('comp')) ||
                              (lab.type === 'physics_lab' && occupiedLabsInSlot.has('phys')) ||
                              (lab.type === 'chemistry_lab' && occupiedLabsInSlot.has('chem'))
                            const isMaint = maintenanceLabKeys.has(lab.id) ||
                              maintenanceLabKeys.has(lab.code?.toLowerCase()) ||
                              (lab.type === 'computer_lab' && maintenanceLabKeys.has('comp')) ||
                              (lab.type === 'physics_lab' && maintenanceLabKeys.has('phys')) ||
                              (lab.type === 'chemistry_lab' && maintenanceLabKeys.has('chem'))
                            const isDisabled = isPrimary || isOcc || isMaint
                            return (
                              <option
                                key={lab.id}
                                value={lab.id}
                                disabled={isDisabled}
                              >
                                {lab.name} {isPrimary ? '(Primary Lab)' : isMaint ? '(Under Maintenance)' : isOcc ? '(Occupied)' : ''}
                              </option>
                            )
                          })}
                        </Select>
                      </div>

                      <div className="space-y-1.5 font-sans">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                            Co-Teacher / Supervisor
                          </label>
                          <span className="text-[10px] font-medium text-zinc-400 dark:text-zinc-500 font-sans">
                            Optional
                          </span>
                        </div>
                        <Select
                          value={coTeacher}
                          onChange={(e) => setCoTeacher(e.target.value)}
                          className="h-10 text-sm font-medium font-sans"
                        >
                          <option value="">Same Teacher ({currentTeacherDisplayName})</option>
                          {infraFaculty
                            .filter((f) => f.name !== currentTeacherDisplayName)
                            .map((f) => (
                              <option key={f.id} value={f.name}>
                                {f.name} ({f.role || 'Faculty'})
                              </option>
                            ))}
                        </Select>
                      </div>

                      {(!coTeacher || coTeacher === currentTeacherDisplayName) && (
                        <div className="sm:col-span-2 p-2.5 rounded-lg bg-zinc-100/80 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700/60 text-xs text-zinc-600 dark:text-zinc-300 font-sans flex items-start gap-2">
                          <Info className="h-4 w-4 text-zinc-400 shrink-0 mt-0.5" />
                          <span>
                            <strong>Single Teacher Supervision:</strong> {currentTeacherDisplayName} will supervise student groups across both facilities during this period.
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 5. Practical Experiment Syllabus & Expected Students (Combined into 1 row) */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                  <div className="sm:col-span-8 space-y-1.5 font-sans">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                      <span>Practical Syllabus Title / Focus</span>
                      <span className="text-rose-500 font-bold">*</span>
                    </label>
                    <Input
                      type="text"
                      required
                      value={bookSubjectTitle}
                      onChange={(e) => setBookSubjectTitle(e.target.value)}
                      placeholder="e.g. Data Structures Lab"
                      className="h-10 text-sm font-medium font-sans"
                    />
                  </div>

                  <div className="sm:col-span-4 space-y-1.5 font-sans">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                      <span>Expected Students</span>
                    </label>
                    <Input
                      type="number"
                      min="1"
                      value={bookStudents}
                      onChange={(e) => setBookStudents(parseInt(e.target.value) || 0)}
                      className="h-10 text-sm font-medium font-sans"
                    />
                  </div>
                </div>
              </div>
          )}

          {/* B. LOG ATTENDANCE TAB */}
          {activeTab === 'log' && (
            <div className="space-y-4 animate-in fade-in duration-150 font-sans">
              <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 flex items-center justify-between font-sans">
                <div>
                  <h4 className="text-xs font-bold text-zinc-950 dark:text-white flex items-center gap-2">
                    <span>{session?.subjectCode} — {session?.subjectTitle}</span>
                    {session?.isDualLab && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold font-sans px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
                        <Building2 className="h-3 w-3 text-indigo-500" />
                        Multi-Lab Facility
                      </span>
                    )}
                  </h4>
                  <p className="text-[11px] text-zinc-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                    <span>{session?.grade} • {session?.isDualLab ? `${session?.lab} + ${session?.secondaryLab || 'Secondary Lab'}` : session?.lab}</span>
                    {session?.coTeacher && session.coTeacher !== session.teacher ? <span>• Co-Teacher: {session.coTeacher}</span> : null}
                    {((session?.labKey === 'comp') || session?.lab?.toLowerCase().includes('comp')) && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.2 rounded-md">
                        <CheckCircle2 className="h-2.5 w-2.5 text-emerald-500" />
                        48-Station Seating Recorded
                      </span>
                    )}
                  </p>
                </div>
                <Badge variant="outline" className="text-[10px] font-medium">
                  {session?.timeSlot}
                </Badge>
              </div>

              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 space-y-3 font-sans">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200 uppercase tracking-wider flex items-center gap-1.5 font-sans">
                      <Users className="h-3.5 w-3.5 text-zinc-400" />
                      Attendance Registry
                    </span>
                    <div className="flex items-center bg-zinc-200 dark:bg-zinc-800 p-0.5 rounded-md text-[10px] font-sans">
                      <button
                        type="button"
                        onClick={() => setAttendanceMode('counter')}
                        className={`px-2 py-0.5 rounded transition-all font-medium ${
                          attendanceMode === 'counter'
                            ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white font-bold shadow-xs'
                            : 'text-zinc-500 hover:text-zinc-900'
                        }`}
                      >
                        Count
                      </button>
                      <button
                        type="button"
                        onClick={() => setAttendanceMode('grid')}
                        className={`px-2 py-0.5 rounded transition-all font-medium ${
                          attendanceMode === 'grid'
                            ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white font-bold shadow-xs'
                            : 'text-zinc-500 hover:text-zinc-900'
                        }`}
                      >
                        Roll Grid
                      </button>
                    </div>
                  </div>

                  <Badge
                    variant={
                      attendancePercent >= 80
                        ? 'success'
                        : attendancePercent >= 50
                        ? 'warning'
                        : 'destructive'
                    }
                  >
                    {presentStudents} Present ({attendancePercent}%)
                  </Badge>
                </div>

                {attendanceMode === 'counter' ? (
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1.5 font-sans">
                      <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">Total Enrolled</label>
                      <Input
                        type="number"
                        min="1"
                        value={totalStudents}
                        onChange={(e) => {
                          const val = Math.max(1, parseInt(e.target.value, 10) || 1)
                          setTotalStudents(val)
                          if (absentCountInput > val) setAbsentCountInput(val)
                        }}
                        required
                        className="h-10 text-sm font-medium font-sans"
                      />
                    </div>
                    <div className="space-y-1.5 font-sans">
                      <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">Absent</label>
                      <Input
                        type="number"
                        min="0"
                        max={totalStudents}
                        value={absentCountInput}
                        onChange={(e) => {
                          const val = Math.max(0, parseInt(e.target.value, 10) || 0)
                          setAbsentCountInput(Math.min(val, totalStudents))
                        }}
                        className="h-10 text-sm font-bold font-sans border-amber-400 dark:border-amber-600"
                        required
                        autoFocus
                      />
                    </div>
                    <div className="space-y-1.5 font-sans">
                      <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">Present</label>
                      <div className="flex h-10 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm items-center justify-center font-bold tabular-nums font-sans">
                        {presentStudents}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 font-sans">
                    <div className="grid grid-cols-8 sm:grid-cols-10 gap-1 max-h-32 overflow-y-auto p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                      {Array.from({ length: totalStudents }, (_, i) => i + 1).map((roll) => {
                        const isAbsent = absentRolls.includes(roll)
                        return (
                          <button
                            key={roll}
                            type="button"
                            onClick={() => toggleRollNumber(roll)}
                            title={isAbsent ? `Roll ${roll}: Absent (click to mark present)` : `Roll ${roll}: Present (click to mark absent)`}
                            className={`h-7 rounded text-xs font-sans font-bold transition-all cursor-pointer active:scale-95 select-none ${
                              isAbsent
                                ? 'bg-rose-600 text-white shadow-xs hover:bg-rose-700'
                                : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                            }`}
                          >
                            {roll}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1.5 font-sans">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                  <span>Practical Topic / What Was Learned</span>
                  <span className="text-rose-500 font-normal">*</span>
                </label>
                <Input
                  type="text"
                  required
                  value={topicLearned}
                  onChange={(e) => setTopicLearned(e.target.value)}
                  placeholder="e.g. Hooke's Law Experiment"
                  className="h-10 text-sm font-medium font-sans"
                />
              </div>

              <div className="space-y-1.5 font-sans">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Remarks (Optional)
                </label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Equipment status, student notes..."
                  className="flex w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2 text-sm text-zinc-900 dark:text-zinc-100 font-sans"
                />
              </div>
            </div>
          )}

          {/* C. SKIP TAB */}
          {activeTab === 'skip' && (
            <div className="space-y-4 animate-in fade-in duration-150 font-sans">
              {!isOwnSession ? (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                    <span>Ownership Guard: Restricted Action</span>
                  </div>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-300">
                    As a Subject Teacher, you are only authorized to skip your own scheduled practical sessions. This slot is currently assigned to <strong>{session?.teacher}</strong>.
                  </p>
                </div>
              ) : session?.isSkipped || session?.status === 'skipped' ? (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs space-y-2">
                  <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-200">
                    <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                    <span>This practical session is currently marked as SKIPPED</span>
                  </div>
                  <p className="text-[11px] text-zinc-700 dark:text-zinc-300">
                    Reason: <strong>{session.skippedReason || 'Class Rescheduled / Not Conducted'}</strong>
                  </p>
                  {session.skippedBy && (
                    <p className="text-[10px] text-zinc-500">Flagged by: {session.skippedBy}</p>
                  )}
                  {onUnskipSession && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        onUnskipSession(session.id)
                        if (onSuccess) onSuccess('Session unskipped and restored to active timetable.')
                        onClose()
                      }}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-sans text-xs font-bold mt-2 h-9 px-4"
                    >
                      <RotateCcw className="h-3 w-3 mr-1" />
                      Unskip / Restore Session
                    </Button>
                  )}
                </div>
              ) : (
                <>
                  <div className="p-3.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs text-zinc-700 dark:text-zinc-300 font-sans">
                    Marking this session as skipped records an institutional audit trail for why the laboratory was not utilized today.
                  </div>

                  <div className="space-y-1.5 font-sans">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      Reason for Non-Conduction
                    </label>
                    <Select
                      value={skipReason}
                      onChange={(e) => setSkipReason(e.target.value)}
                      className="h-10 text-sm font-medium font-sans"
                    >
                      <option value="Theory Class Conducted in Classroom">Theory Class Conducted in Classroom</option>
                      <option value="Assigned Teacher on Leave / Absent">Assigned Teacher on Leave / Absent</option>
                      <option value="Institutional Event / Assembly">Institutional Event / Assembly</option>
                      <option value="Power Failure / Maintenance">Power Failure / Maintenance</option>
                      <option value="Examination Period">Examination Period</option>
                      <option value="Other">Other Reason</option>
                    </Select>
                  </div>

                  <div className="space-y-1.5 font-sans">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      Notes (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Additional notes..."
                      className="flex w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2 text-sm text-zinc-900 dark:text-zinc-100 font-sans"
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {/* D. MERGE TAB */}
          {activeTab === 'merge' && (
            <div className="space-y-4 animate-in fade-in duration-150 font-sans">
              {isAlreadyMergedOrExtended ? (
                <div className="p-4 rounded-xl bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800 text-xs space-y-2">
                  <div className="text-violet-900 dark:text-violet-200 font-bold flex items-center gap-1.5">
                    <Split className="h-4 w-4" />
                    <span>Split Multi-Period Block</span>
                  </div>
                  <p className="text-zinc-600 dark:text-zinc-300 text-[11px]">
                    This session is currently a consolidated multi-period block. Splitting will unmerge it back into single periods.
                  </p>
                </div>
              ) : nextSession ? (
                <div className="p-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-xs space-y-2">
                  <div className="text-indigo-900 dark:text-indigo-200 font-bold flex items-center gap-1.5">
                    <Merge className="h-4 w-4" />
                    <span>Merge with {nextSession.subjectCode}</span>
                  </div>
                  <p className="text-zinc-600 dark:text-zinc-300 text-[11px]">
                    Consolidates both consecutive classes into a combined 2-period practical block.
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800 text-xs space-y-2">
                  <div className="text-violet-900 dark:text-violet-200 font-bold flex items-center gap-1.5">
                    <Clock className="h-4 w-4" />
                    <span>Extend into Next Period</span>
                  </div>
                  <p className="text-zinc-600 dark:text-zinc-300 text-[11px]">
                    The next period is free. Extending will stretch this experiment across 2 consecutive slots.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* E. DELETE TAB */}
          {activeTab === 'delete' && (
            <div className="space-y-4 animate-in fade-in duration-150 font-sans">
              <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 space-y-2 font-sans">
                <div className="font-bold flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                  <Trash2 className="h-4 w-4" />
                  <span>Remove Schedule Slot</span>
                </div>
                <p>
                  Are you sure you want to remove <strong>{session?.subjectCode}</strong> ({session?.day} at {session?.timeSlot}) from the routine?
                </p>
              </div>
            </div>
          )}

          {/* F. PROXY / SUBSTITUTE ASSIGNMENT TAB */}
          {activeTab === 'substitute' && session && (
            <div className="space-y-4 animate-in fade-in duration-150 font-sans">
              <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/60 text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-indigo-950 dark:text-indigo-200">
                  <UserCheck className="h-4 w-4 text-indigo-600" />
                  <span>Teacher Substitution Assignment</span>
                </div>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-300 font-sans">
                  Assign an available substitute teacher to conduct <strong>{session.subjectCode}</strong> ({session.timeSlot}) in place of <strong>{session.teacher}</strong>.
                </p>
              </div>

              {subError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>{subError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3.5">
                <div className="space-y-1.5 font-sans">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Original Subject Teacher
                  </label>
                  <Input
                    type="text"
                    disabled
                    value={session.teacher}
                    className="h-10 text-sm bg-zinc-100 dark:bg-zinc-800 text-xs opacity-80 font-sans"
                  />
                </div>

                <div className="space-y-1.5 font-sans">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Effective Date (लागू हुने मिति)
                  </label>
                  <NepaliDatePicker
                    value={subDate}
                    onChange={(d) => setSubDate(d)}
                    placeholder="मिति छान्नुहोस् / Effective Date"
                  />
                </div>
              </div>

              <div className="space-y-1.5 font-sans">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Select Substitute Subject Teacher *
                </label>
                <Select
                  value={subTeacherId}
                  onChange={(e) => {
                    setSubTeacherId(e.target.value)
                    setSubError(null)
                  }}
                  className="h-10 text-sm font-medium font-sans"
                >
                  {infraFaculty
                    .filter((f) => f.name.toLowerCase() !== session.teacher.toLowerCase())
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.dept || f.role || 'Teacher'})
                      </option>
                    ))}
                </Select>
              </div>

              <div className="space-y-1.5 font-sans">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Reason for Proxy Assignment
                </label>
                <Input
                  type="text"
                  placeholder="e.g. Examiner duty, sick leave"
                  value={subReason}
                  onChange={(e) => setSubReason(e.target.value)}
                  className="h-10 text-sm bg-white dark:bg-zinc-900 font-sans"
                />
              </div>
            </div>
          )}

          {/* G. REPORT INCIDENT / BREAKAGE TAB */}
          {activeTab === 'incident' && session && (
            <div className="space-y-3.5 animate-in fade-in duration-150 font-sans">
              <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/60 text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-rose-950 dark:text-rose-200">
                  <AlertTriangle className="h-4 w-4 text-rose-600" />
                  <span>Report Laboratory Incident or Equipment Breakage</span>
                </div>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-300 font-sans">
                  Instantly notifies <strong>Admin</strong>, <strong>Lab In-Charge</strong>, and routes major damages to <strong>Head of Department (HOD)</strong>.
                </p>
              </div>

              <IncidentPhotoUploader
                photos={incPhotos}
                onChange={setIncPhotos}
                disabled={isSubmitting}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5 font-sans">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Issue Category *
                  </label>
                  <Select
                    value={incType}
                    onChange={(e) => {
                      const val = e.target.value
                      setIncType(val)
                      const found = scopedIncCategories.find((c) => c.name === val || c.id === val)
                      if (found) {
                        const sev = found.default_severity
                        setIncSeverity(sev === 'critical' ? 'major_critical' : sev === 'high' || sev === 'medium' ? 'moderate' : 'minor')
                      }
                    }}
                    className="h-10 text-sm font-medium font-sans"
                  >
                    {scopedIncCategories.length > 0 ? (
                      scopedIncCategories.map((cat) => (
                        <option key={cat.id} value={cat.name}>
                          {cat.name}
                        </option>
                      ))
                    ) : (
                      <option value="General Equipment Damage">General Equipment Damage</option>
                    )}
                  </Select>
                </div>

                <div className="space-y-1.5 font-sans">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Severity *
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 h-10">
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
                        onClick={() => setIncSeverity(opt.id)}
                        className={
                          'rounded-lg text-xs font-bold transition-all cursor-pointer ' +
                          (incSeverity === opt.id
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

              <div className="space-y-2 font-sans">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Affected Item / Station
                  </label>
                  <span className="text-[10px] text-zinc-400">Tap chip or type ID</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(selectedIncCatObj && Array.isArray(selectedIncCatObj.quick_items) && selectedIncCatObj.quick_items.length > 0
                    ? selectedIncCatObj.quick_items
                    : ['Workstation / Equipment', 'Power / Switch', 'Lab Table / Fixture']
                  ).map((preset) => {
                    const selected = incEquipment.toLowerCase() === preset.toLowerCase()
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setIncEquipment(selected ? '' : preset)}
                        className={
                          'px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer flex items-center gap-1 ' +
                          (selected
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                            : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-indigo-400')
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
                  placeholder="Or type specific ID (e.g. PC-07, Multimeter #3, Beaker)"
                  value={incEquipment}
                  onChange={(e) => setIncEquipment(e.target.value)}
                  className="h-9.5 text-sm bg-white dark:bg-zinc-900 font-sans"
                />
              </div>

              <div className="space-y-1.5 font-sans">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Summary Headline
                  </label>
                  {!isIncTitleEdited && (
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                      Auto-filled
                    </span>
                  )}
                </div>
                <Input
                  type="text"
                  placeholder="Short headline"
                  value={incTitle}
                  onChange={(e) => {
                    setIsIncTitleEdited(true)
                    setIncTitle(e.target.value)
                  }}
                  className="h-9.5 text-sm bg-white dark:bg-zinc-900 font-sans"
                />
              </div>

              <div className="space-y-1.5 font-sans">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Quick Note <span className="text-zinc-400 font-normal">(Optional)</span>
                </label>
                <textarea
                  rows={2}
                  value={incRemarks}
                  onChange={(e) => setIncRemarks(e.target.value)}
                  placeholder="Any extra detail (optional if photo attached)..."
                  className="flex w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2 text-sm text-zinc-900 dark:text-zinc-100 font-sans"
                />
              </div>

              <div>
                {!showIncRolls && !incRolls ? (
                  <button
                    type="button"
                    onClick={() => setShowIncRolls(true)}
                    className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 flex items-center gap-1.5 py-1 cursor-pointer transition-colors"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>+ Tag Student Roll(s) (if student-caused)</span>
                  </button>
                ) : (
                  <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800/80 space-y-2">
                    <div className="flex items-center gap-2">
                      <Input
                        type="text"
                        placeholder={`Involved Student Roll(s) in ${session.grade}, e.g. 14 or 12, 19`}
                        value={incRolls}
                        onChange={(e) => setIncRolls(e.target.value)}
                        className="h-9 text-xs bg-white dark:bg-zinc-900 font-sans flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setIncRolls('')
                          setIncLookedUpStudents([])
                          setIncMissingRolls([])
                          setShowIncRolls(false)
                        }}
                        className="p-2 rounded-lg text-zinc-400 hover:text-zinc-600 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {incLookedUpStudents.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {incLookedUpStudents.map((st) => (
                          <div
                            key={st.student_id}
                            className="flex items-center gap-2 p-1.5 px-2.5 rounded-xl bg-emerald-500/5 border border-emerald-500/25 text-xs"
                          >
                            <div className="h-7 w-7 rounded-full overflow-hidden bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center shrink-0">
                              {st.photo_url ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={st.photo_url} alt={st.full_name} className="h-full w-full object-cover" />
                              ) : (
                                <span className="font-bold text-emerald-700 dark:text-emerald-300 text-[11px]">
                                  {st.full_name.slice(0, 1).toUpperCase()}
                                </span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-zinc-900 dark:text-white truncate">{st.full_name}</div>
                              <div className="text-[10px] font-mono text-zinc-500">
                                Roll #{st.roll_number} &bull; {session.grade}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {incMissingRolls.length > 0 && (
                      <p className="text-[10px] font-mono text-amber-600 dark:text-amber-400">
                        Roll #{incMissingRolls.join(', #')} not found in active {session.grade} roster.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Sticky Docked Footer Actions */}
        <div className="shrink-0 p-3.5 px-6 border-t border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/95 dark:bg-zinc-900/95 backdrop-blur-sm flex items-center justify-between gap-3 font-sans">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
            className="h-10 px-4 text-xs font-semibold font-sans"
          >
            Cancel
          </Button>

          <Button
            type="submit"
            size="sm"
            disabled={
              isSubmitting ||
              (activeTab === 'book' && isSelectedLabOccupied) ||
              (activeTab === 'skip' && (!isOwnSession || Boolean(session?.isSkipped || session?.status === 'skipped')))
            }
            className={`h-10 px-5 gap-1.5 text-xs font-bold font-sans text-white shadow-xs ${
              activeTab === 'book'
                ? 'bg-indigo-600 hover:bg-indigo-700'
                : activeTab === 'log'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : activeTab === 'skip'
                ? 'bg-amber-600 hover:bg-amber-700'
                : activeTab === 'merge'
                ? 'bg-violet-600 hover:bg-violet-700'
                : activeTab === 'substitute'
                ? 'bg-indigo-600 hover:bg-indigo-700'
                : 'bg-rose-600 hover:bg-rose-700'
            }`}
          >
            {isSubmitting ? (
              <span className="flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Saving...</span>
              </span>
            ) : activeTab === 'book' ? (
              <>
                <CalendarPlus className="h-3.5 w-3.5" />
                <span>{isTeacher ? 'Submit Slot Booking Request' : (session?.id && !isBookingMode ? 'Update & Save Schedule' : 'Allocate & Save Schedule')}</span>
              </>
            ) : activeTab === 'log' ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{existingLog ? 'Update Practical Record' : 'Confirm Practical Record'}</span>
              </>
            ) : activeTab === 'skip' ? (
              <>
                <AlertCircle className="h-3.5 w-3.5" />
                <span>
                  {!isOwnSession
                    ? 'Skip Restricted (Other Teacher)'
                    : session?.isSkipped || session?.status === 'skipped'
                    ? 'Already Skipped'
                    : 'Confirm Skip Flag'}
                </span>
              </>
            ) : activeTab === 'merge' ? (
              isAlreadyMergedOrExtended ? (
                <>
                  <Split className="h-3.5 w-3.5" />
                  <span>Split Block</span>
                </>
              ) : (
                <>
                  <Merge className="h-3.5 w-3.5" />
                  <span>Confirm Merge</span>
                </>
              )
            ) : activeTab === 'substitute' ? (
              <>
                <UserCheck className="h-3.5 w-3.5" />
                <span>Assign Proxy Teacher</span>
              </>
            ) : activeTab === 'incident' ? (
              <>
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Submit Damage Report</span>
              </>
            ) : (
              <>
                <Trash2 className="h-3.5 w-3.5" />
                <span>Confirm Delete</span>
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  </div>
  )
}
