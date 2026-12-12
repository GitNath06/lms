'use client'

import React, { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import {
  Calendar,
  Printer,
  Plus,
  Filter,
  User,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  HelpCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import AdvancedCalendar from './advanced-calendar'
import SessionActionModal from '@/components/schedules/session-action-modal'
import { getCurrentUserProfile, UserProfile } from '@/app/actions/auth'
import { useRoutineState } from '@/hooks/use-routine-state'
import { useInfrastructureState } from '@/hooks/use-infrastructure-state'
import { useCalendarSettings, CalendarSettings } from '@/hooks/use-calendar-settings'
import { getWeekDates } from '@/lib/master-data'
import { useLiveSchedule } from '@/hooks/use-live-schedule'
import { INSTITUTION_CONFIG } from '@/lib/institution'
import { fetchWithClientCache, getCachedData } from '@/lib/cache/client-query-cache'

interface SchedulesClientProps {
  initialSettings?: CalendarSettings | null
  initialUser?: UserProfile | null
}

export default function SchedulesClient({
  initialSettings,
  initialUser,
}: SchedulesClientProps) {
  const [labFilter, setLabFilter] = useState('all')
  const [teacherFilter, setTeacherFilter] = useState('all')
  const [weekOffset, setWeekOffset] = useState<number>(0)
const [isAdhocOpen, setIsAdhocOpen] = useState(false)
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(initialUser || null)
  const [mounted, setMounted] = useState(false)

  const { now } = useLiveSchedule()
  const { routines, addSession, requestSlotBooking } = useRoutineState()
  const { faculty: infraFaculty, labs: infraLabs, periods: infraPeriods } = useInfrastructureState()
  const defaultBookingLab = infraLabs.find((lab) => lab.status === 'Operational')
  const defaultBookingLabCategory = defaultBookingLab?.type
    ? defaultBookingLab.type.replace(/_lab$/, '').replace(/_/g, ' ')
    : ''
  const { startDay, settings: activeCalendarSettings } = useCalendarSettings(initialSettings)

  // Fetch Current User Profile if not passed from server
  useEffect(() => {
    setMounted(true)
    if (!initialUser) {
      const cached = getCachedData<UserProfile>('auth:current-user-profile')
      if (cached) {
        setCurrentUser(cached)
        if (cached.role === 'teacher') {
          setTeacherFilter('my_sessions')
        }
      }
      fetchWithClientCache('auth:profile', () => getCurrentUserProfile(), { staleTimeMs: 120_000 })
        .then((user) => {
          setCurrentUser(user)
          if (user?.role === 'teacher') {
            setTeacherFilter('my_sessions')
          }
        })
        .catch(() => {})
    } else if (initialUser?.role === 'teacher') {
      setTeacherFilter('my_sessions')
    }
  }, [initialUser])

  // Teacher List for Filters: Single Source of Truth from approved faculty profiles only
  const teacherList = useMemo(() => {
    const set = new Set<string>()
    infraFaculty.forEach((f) => {
      if (f.name) set.add(f.name)
    })
    return Array.from(set).sort()
  }, [infraFaculty])

  // Week Dates calculation for header navigation
  const baseDate = useMemo(() => {
    const d = new Date(now)
    d.setDate(d.getDate() + weekOffset * 7)
    return d
  }, [now, weekOffset])

  const weekDates = useMemo(() => getWeekDates(baseDate, startDay), [baseDate, startDay])
  const startDayInfo = weekDates[0]
  const endDayInfo = weekDates[weekDates.length - 1]

  const searchParams = useSearchParams()
  const focusSlotId = searchParams.get('focusSlotId')

  // Auto-align weekOffset and reset filters when focused from a notification
  useEffect(() => {
    if (!focusSlotId || !routines || routines.length === 0) return
    const target = routines.find((r) => r.id === focusSlotId)
    if (!target) return

    const sessionDateStr = target.specificDate || target.date
    if (sessionDateStr) {
      const sessionDate = new Date(sessionDateStr)
      if (!isNaN(sessionDate.getTime())) {
        const nowD = new Date(now)
        const nowDay = nowD.getDay()
        const startOffset = startDay === 'mon' ? ((nowDay + 6) % 7) : nowDay
        const nowWeekStart = new Date(nowD)
        nowWeekStart.setDate(nowWeekStart.getDate() - startOffset)
        nowWeekStart.setHours(0, 0, 0, 0)

        const targetDay = sessionDate.getDay()
        const targetOffset = startDay === 'mon' ? ((targetDay + 6) % 7) : targetDay
        const targetWeekStart = new Date(sessionDate)
        targetWeekStart.setDate(targetWeekStart.getDate() - targetOffset)
        targetWeekStart.setHours(0, 0, 0, 0)

        const diffWeeks = Math.round((targetWeekStart.getTime() - nowWeekStart.getTime()) / (7 * 24 * 60 * 60 * 1000))
        setWeekOffset(diffWeeks)
      }
    }
    setTeacherFilter('all')
    setLabFilter('all')
  }, [focusSlotId, routines, now, startDay])

  const isTeacher = currentUser?.role === 'teacher'

  return (
    <div className="flex flex-col h-[calc(100dvh-146px)] md:h-[calc(100vh-84px)] -m-4 md:-m-6 px-1.5 pt-2 pb-1 md:p-4 space-y-2 md:space-y-2.5 animate-in fade-in duration-300 select-none overflow-hidden">
      {/* Universal Dynamic Print CSS for Timetable */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @page {
              size: A4 landscape;
              margin: 6mm 8mm;
            }
            @media print {
              header, nav, aside, [role="navigation"], .no-print, [class*="no-print"] {
                display: none !important;
              }
              body, html {
                background: #ffffff !important;
                color: #000000 !important;
                overflow: visible !important;
                height: auto !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }
              main, [role="main"] {
                padding: 0 !important;
                margin: 0 !important;
                overflow: visible !important;
                height: auto !important;
                max-height: none !important;
              }
              .schedule-print-container {
                page-break-inside: avoid !important;
                break-inside: avoid !important;
              }
            }
          `,
        }}
      />

      {/* Official Print Letterhead Banner (Rendered only on @media print) */}
      <div className="hidden print:block text-center pb-2 border-b-2 border-zinc-900 mb-3 font-sans">
        <h2 className="text-xs font-bold uppercase tracking-wide text-zinc-800">
          {INSTITUTION_CONFIG.nameNepali}
        </h2>
        <h1 className="text-base font-black uppercase tracking-wider text-zinc-950">
          {INSTITUTION_CONFIG.name}
        </h1>
        <p className="text-[9px] text-zinc-600 font-mono">
          {INSTITUTION_CONFIG.department} • {INSTITUTION_CONFIG.location}
        </p>
        <div className="mt-1.5 pt-1 border-t border-zinc-300 flex items-center justify-between text-[8.5px] font-mono">
          <span className="font-bold uppercase tracking-wider">
            WEEKLY LABORATORY TIMETABLE &amp; PRACTICAL ROUTINE
          </span>
         <span className="font-semibold text-zinc-700" suppressHydrationWarning>
            Academic Year: {INSTITUTION_CONFIG.academicYear} • Week:{' '}
            {mounted
              ? `${startDayInfo?.formattedEng} – ${endDayInfo?.formattedEng} (${startDayInfo?.formattedNp} – ${endDayInfo?.formattedNp})`
              : '—'}
          </span>
        </div>
      </div>

      {/* Sleek Command Toolbar: Ultra-Compact 2-Row Mobile Layout + Rigid Desktop Row */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 bg-white/95 dark:bg-zinc-900/95 p-2 px-2.5 sm:px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-[0_1px_3px_0_rgba(0,0,0,0.06),0_1px_2px_-1px_rgba(0,0,0,0.06)] backdrop-blur-md shrink-0 print:hidden">
        {/* Top / Left Section */}
        <div className="flex items-center justify-between lg:justify-start gap-2 w-full lg:w-auto">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="h-7 w-7 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 flex items-center justify-center border border-zinc-200/80 dark:border-zinc-700/80 shrink-0">
              <Calendar className="h-3.5 w-3.5" />
            </div>
            <h2 className="text-xs sm:text-sm font-bold tracking-tight text-zinc-950 dark:text-white font-heading whitespace-nowrap">
              Lab Timetable
            </h2>
            <span className="px-1.5 py-0.2 text-[9px] font-sans font-bold tabular-nums rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1 shrink-0">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
              2083
            </span>
          </div>

          {/* Mobile-only: Lab Dropdown + Compact '+' Quick Book Button */}
          <div className="flex lg:hidden items-center gap-1.5 shrink-0">
            <select
              suppressHydrationWarning
              value={labFilter}
              onChange={(e) => setLabFilter(e.target.value)}
              className="h-7 px-2 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 focus:outline-none max-w-[115px] truncate"
            >
              <option value="all">All Labs</option>
              {(mounted && infraLabs && infraLabs.length > 0 ? infraLabs : []).map((l: any) => (
                <option key={l.id} value={l.id}>
                  {l.name.replace(/\s+(Laboratory|Lab).*$/i, '')} Lab
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setIsAdhocOpen(true)}
              title={isTeacher ? 'Request Slot' : 'Book Slot'}
              className="h-7 w-7 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 hover:opacity-90 flex items-center justify-center shadow-2xs active:scale-95 transition-all cursor-pointer shrink-0"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
            </button>
          </div>

          {/* Desktop Segmented Lab Switcher */}
          <div className="hidden lg:flex items-center gap-0.5 p-0.5 bg-zinc-100 dark:bg-zinc-800/80 rounded-lg text-xs font-sans border border-zinc-200/60 dark:border-zinc-700/60 shrink-0">
            <button
              type="button"
              onClick={() => setLabFilter('all')}
              className={`px-2 py-1 rounded-md transition-all font-semibold text-[11px] ${
                labFilter === 'all'
                  ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              All Labs
            </button>
            {((mounted && infraLabs && infraLabs.length > 0) ? infraLabs : [
              { id: 'comp', name: 'Computer' },
              { id: 'phys', name: 'Physics' },
              { id: 'chem', name: 'Chemistry' },
              { id: 'bio', name: 'Biology' },
            ]).map((l: any) => {
              const shortName = l.name.replace(/\s+(Laboratory|Lab).*$/i, '')
              const isActive = labFilter === l.id
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLabFilter(l.id)}
                  className={`px-2 py-1 rounded-md transition-all flex items-center gap-1 text-[11px] ${
                    isActive
                      ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white font-semibold shadow-xs'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-zinc-400'}`} />
                  <span>{shortName}</span>
                </button>
              )
            })}
          </div>

          {/* Desktop Subject Teacher Scope Filter */}
          <div className="hidden lg:flex items-center gap-1 font-sans shrink-0">
            {isTeacher ? (
              <div className="flex items-center gap-0.5 p-0.5 bg-zinc-100 dark:bg-zinc-800/80 rounded-lg text-xs border border-zinc-200/60 dark:border-zinc-700/60">
                <button
                  type="button"
                  onClick={() => setTeacherFilter('my_sessions')}
                  className={`px-2 py-1 rounded-md transition-all flex items-center gap-1 font-semibold text-[11px] ${
                    teacherFilter === 'my_sessions'
                      ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <User className="h-3 w-3" />
                  <span>My Sessions</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTeacherFilter('all')}
                  className={`px-2 py-1 rounded-md transition-all font-semibold text-[11px] ${
                    teacherFilter === 'all'
                      ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <span>All</span>
                </button>
              </div>
            ) : (
              <select
                suppressHydrationWarning
                value={teacherFilter}
                onChange={(e) => setTeacherFilter(e.target.value)}
                className="h-8 pl-3 pr-7 bg-zinc-100/90 dark:bg-zinc-800/90 border border-zinc-200/80 dark:border-zinc-700/80 rounded-lg text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-sans cursor-pointer shadow-2xs max-w-[145px] truncate"
              >
                <option value="all">All Subject Teachers</option>
                {mounted &&
                  teacherList.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
              </select>
            )}
          </div>
        </div>

        {/* Row 2 on Mobile (Teacher Toggle + Date Adjuster side-by-side) / Right Section on Desktop */}
        <div className="flex items-center justify-between lg:justify-end gap-2.5 w-full lg:w-auto">
          {/* Mobile-only Half-Width Teacher Scope Filter */}
          <div className="flex lg:hidden items-center shrink-0">
            {isTeacher ? (
              <div className="flex items-center gap-1 p-0.5 bg-zinc-100 dark:bg-zinc-800/90 rounded-lg border border-zinc-200/70 dark:border-zinc-700/70">
                <button
                  type="button"
                  onClick={() => setTeacherFilter('my_sessions')}
                  className={`px-2 py-1 rounded-md transition-all font-semibold text-[10px] whitespace-nowrap ${
                    teacherFilter === 'my_sessions'
                      ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 shadow-2xs'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  My Sessions
                </button>
                <button
                  type="button"
                  onClick={() => setTeacherFilter('all')}
                  className={`px-3.5 py-1 rounded-md transition-all font-semibold text-[10px] whitespace-nowrap ${
                    teacherFilter === 'all'
                      ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 shadow-2xs'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  All
                </button>
              </div>
            ) : (
              <select
                suppressHydrationWarning
                value={teacherFilter}
                onChange={(e) => setTeacherFilter(e.target.value)}
                className="h-7 px-2 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-[10px] font-semibold text-zinc-800 dark:text-zinc-200 max-w-[115px] truncate"
              >
                <option value="all">All</option>
                {mounted &&
                  teacherList.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
              </select>
            )}
          </div>

          {/* Week Navigation Controls */}
          <div className="flex items-center justify-between flex-1 lg:flex-initial bg-zinc-100/90 dark:bg-zinc-800/90 p-0.5 rounded-lg border border-zinc-200/70 dark:border-zinc-700/70 font-sans text-xs min-w-0">
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w - 1)}
              className="h-6 lg:h-7 w-4 lg:w-7 rounded-md hover:bg-white dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer flex items-center justify-center shrink-0"
              title="Previous Week"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>

            <div suppressHydrationWarning className="flex-1 flex items-center justify-center gap-0.5 sm:gap-1 px-0 py-0.5 text-[8.5px] sm:text-xs font-semibold tracking-tight lg:w-[315px] text-center select-none font-sans overflow-hidden min-w-0">
              <CalendarDays className="h-3 w-3 text-emerald-500 shrink-0 hidden sm:inline" />
              <span suppressHydrationWarning className="text-zinc-800 dark:text-zinc-200 whitespace-nowrap truncate">
                {startDayInfo?.formattedEng} – {endDayInfo?.formattedEng}
              </span>
              <span className="text-zinc-400 shrink-0">•</span>
              <span suppressHydrationWarning className="text-[8.5px] sm:text-xs text-amber-700 dark:text-amber-400 whitespace-nowrap truncate">
                {startDayInfo?.formattedNp} – {endDayInfo?.formattedNp}
              </span>
              {weekOffset === 0 ? (
                <span className="hidden sm:inline-block px-1.5 py-0.2 rounded text-[9px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-extrabold uppercase shrink-0">
                  Current
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setWeekOffset(0)}
                  title="Reset to current week"
                  className="px-1 py-0.2 rounded text-[9px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-extrabold cursor-pointer shrink-0"
                >
                  {weekOffset > 0 ? `+${weekOffset}w` : `${weekOffset}w`}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setWeekOffset((w) => w + 1)}
              className="h-6 lg:h-7 w-4 lg:w-7 rounded-md hover:bg-white dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer flex items-center justify-center shrink-0"
              title="Next Week"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <Link
            href="/guide?chapter=visual-schedules"
            className="hidden lg:inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white bg-zinc-100/80 dark:bg-zinc-800/70 border border-zinc-200 dark:border-zinc-700/70 transition-colors shrink-0"
          >
            <HelpCircle className="h-3.5 w-3.5 text-emerald-500" />
            <span>Guide</span>
          </Link>

          <Link
            href={`/print/schedule?weekOffset=${weekOffset}&lab=${encodeURIComponent(labFilter)}&teacher=${encodeURIComponent(teacherFilter)}`}
            title="Open Official A4 Landscape Timetable Print Sheet"
            className="inline-flex items-center gap-1.5 h-7 lg:h-8 px-2 lg:px-2.5 rounded-md text-xs font-semibold border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-sans shrink-0 transition-colors"
          >
            <Printer className="h-3.5 w-3.5 text-indigo-500" />
            <span className="hidden sm:inline">Print Routine</span>
          </Link>

          <Button
            size="sm"
            className="hidden lg:inline-flex h-8 px-3 text-xs font-semibold gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-sans shadow-xs shrink-0 whitespace-nowrap"
            onClick={() => setIsAdhocOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{isTeacher ? 'Request Slot' : 'Book Slot'}</span>
          </Button>
        </div>
      </div>

      {/* Main Expansive Calendar Canvas (Takes 100% Remaining Height) */}
      <div className="flex-1 w-full overflow-hidden min-h-0 print:overflow-visible print:h-auto schedule-print-container">
        <AdvancedCalendar
          labFilter={labFilter}
          teacherFilter={teacherFilter}
          currentUser={currentUser}
          weekOffset={weekOffset}
          focusSlotId={focusSlotId}
          initialCalendarSettings={activeCalendarSettings}
        />
      </div>

      {/* Ad-hoc / New Slot Booking or Request Modal */}
      <SessionActionModal
        isOpen={isAdhocOpen}
        onClose={() => setIsAdhocOpen(false)}
        currentUser={currentUser}
        sessionDate={startDayInfo?.dateStr}
        allRoutines={routines}
        session={{
          id: 'adhoc-new-booking-draft',
          day: 'Monday',
          dayKey: 'mon',
          timeSlot: infraPeriods?.[0]?.label || '',
          slotId: infraPeriods?.[0]?.id || 't1',
          span: 1,
          subjectCode: '',
          subjectTitle: '',
          grade: 'Class 12',
          gradeKey: 'class-12',
          teacher: isTeacher ? (currentUser?.full_name || 'Practical Subject Teacher') : 'Assigned Subject Teacher',
          teacherId: isTeacher ? (currentUser?.id || null) : null,
          date: startDayInfo?.dateStr,
          specificDate: startDayInfo?.dateStr,
          isAdHoc: true,
          lab: defaultBookingLab?.name || '',
          labKey: defaultBookingLab?.id || '',
          defaultStudents: defaultBookingLab?.capacity || 0,
          category: defaultBookingLabCategory,
          dotColor: 'bg-indigo-500',
          badgeColor: 'bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200 border-indigo-200 dark:border-indigo-700',
          accentColor: 'border-l-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20 text-zinc-950 dark:text-white',
        }}
        initialMode="book"
        onAddSession={isTeacher ? (s) => requestSlotBooking(s, currentUser?.full_name || 'Subject Teacher') : addSession}
      />
    </div>
  )
}

