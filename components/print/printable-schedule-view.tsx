'use client'

import React, { useMemo, useRef } from 'react'
import { useSearchParams } from 'next/navigation'
import { CalendarDays } from 'lucide-react'
import PrintLayout from '@/components/print/print-layout'
import { INSTITUTION_CONFIG } from '@/lib/institution'
import { useRoutineState } from '@/hooks/use-routine-state'
import { useInfrastructureState } from '@/hooks/use-infrastructure-state'
import { useCalendarSettings } from '@/hooks/use-calendar-settings'
import { useSubstitutionState } from '@/hooks/use-substitution-state'
import { useLiveSchedule } from '@/hooks/use-live-schedule'
import {
  MasterRoutineItem,
  DayKey,
  getOrderedDays,
  getWeekDates,
  isDateWithinHoliday,
  formatGradeBadge,
} from '@/lib/master-data'
import { getNepaliDate } from '@/lib/nepali-date'
import { UserProfile } from '@/app/actions/auth'
import { usePrintStudio, StudioColumnDefinition } from '@/hooks/use-print-studio'
import { StudioHeaderCell, StudioRowToggleButton } from '@/components/print/studio-table-primitives'

interface PrintableScheduleViewProps {
  initialUser?: UserProfile | null
}

function formatRangeTo12Hour(range?: string): string {
  if (!range) return ''
  return range.replace(/\b([01]?\d|2[0-3]):([0-5]\d)(?!\s*[AP]M)\b/gi, (_, hStr, mStr) => {
    const h = parseInt(hStr, 10)
    const suffix = h >= 12 ? 'PM' : 'AM'
    const h12 = h % 12 === 0 ? 12 : h % 12
    return `${String(h12).padStart(2, '0')}:${mStr} ${suffix}`
  })
}

function getShortLabCode(labKey?: string, labCode?: string, labName?: string): string {
  if (labCode && labCode.trim()) return labCode.trim().toUpperCase()
  const key = (labKey || '').toLowerCase()
  if (key === 'comp' || key.includes('computer')) return 'COMP'
  if (key === 'phys' || key.includes('physics')) return 'PHYS'
  if (key === 'chem' || key.includes('chemistry')) return 'CHEM'
  if (key === 'bio' || key.includes('biology')) return 'BIO'
  if (key === 'steam') return 'STEAM'
  if (labName) {
    return labName
      .replace(/laboratory|lab/gi, '')
      .trim()
      .slice(0, 6)
      .toUpperCase()
  }
  return 'LAB'
}

export default function PrintableScheduleView({ initialUser = null }: PrintableScheduleViewProps) {
  const searchParams = useSearchParams()
  const weekOffsetParam = parseInt(searchParams.get('weekOffset') || '0', 10)
  const weekOffset = Number.isFinite(weekOffsetParam) ? weekOffsetParam : 0
  const labFilter = searchParams.get('lab') || 'all'
  const teacherFilter = searchParams.get('teacher') || 'all'
  const tableRef = useRef<HTMLTableElement | null>(null)

  const { now } = useLiveSchedule()
  const { routines } = useRoutineState()
  const { holidays, labs, periods } = useInfrastructureState()
  const { startDay, sundayWeekend, saturdayWeekend } = useCalendarSettings()
  const { getSubForSession } = useSubstitutionState()

  const baseDate = useMemo(() => {
    const d = new Date(now)
    d.setDate(d.getDate() + weekOffset * 7)
    return d
  }, [now, weekOffset])

  const currentBsYear = useMemo(() => getNepaliDate(baseDate).bsYear, [baseDate])
  const weekDates = useMemo(() => getWeekDates(baseDate, startDay), [baseDate, startDay])
  const startDayInfo = weekDates[0]
  const endDayInfo = weekDates[weekDates.length - 1]

  const studioColumns = useMemo<StudioColumnDefinition[]>(() => {
    const dayCol: StudioColumnDefinition = {
      id: 'day_col',
      label: `DAY // ${currentBsYear}`,
      widthPercent: 12,
      minWidthPercent: 8,
      locked: true,
    }
    const slotShare = periods.length > 0 ? Number((88 / periods.length).toFixed(2)) : 12
    const slotCols: StudioColumnDefinition[] = periods.map((slot) => ({
      id: `slot-${slot.id}`,
      label: slot.name,
      widthPercent: slotShare,
      minWidthPercent: 6,
      defaultAlign: 'center',
    }))
    return [dayCol, ...slotCols]
  }, [periods, currentBsYear])

  const studio = usePrintStudio({
    storageKey: 'lmr_print_studio_schedule_v2',
    columns: studioColumns,
  })

  const visiblePeriods = useMemo(() => {
    const visibleSet = new Set(studio.visibleColumnIds)
    return periods.filter((slot) => visibleSet.has(`slot-${slot.id}`))
  }, [periods, studio.visibleColumnIds])

  const orderedDays = useMemo(() => getOrderedDays(startDay), [startDay])
  const displayedDays = useMemo(() => {
    if (sundayWeekend && saturdayWeekend) {
      return orderedDays.filter((d) => d.id !== 'sat' && d.id !== 'sun')
    }
    if (saturdayWeekend && !sundayWeekend) {
      return orderedDays.filter((d) => d.id !== 'sat')
    }
    return orderedDays
  }, [orderedDays, sundayWeekend, saturdayWeekend])

  const orderedDayIds = useMemo(() => displayedDays.map((d) => d.id), [displayedDays])

  const isDayOff = (d: DayKey) =>
    (d === 'sat' && saturdayWeekend) || (d === 'sun' && sundayWeekend)

  const filteredRoutine = useMemo(() => {
    return routines.filter((s) => {
      if (s.status === 'rejected') return false
      if (labFilter !== 'all' && s.labKey !== labFilter && s.lab !== labFilter) {
        return false
      }
      if (teacherFilter !== 'all') {
        if (teacherFilter === 'my_sessions' && initialUser) {
          const matchesId = s.teacherId && s.teacherId === initialUser.id
          const matchesName =
            initialUser.full_name &&
            s.teacher?.toLowerCase() === initialUser.full_name.toLowerCase()
          if (!matchesId && !matchesName) return false
        } else if (s.teacher !== teacherFilter) {
          return false
        }
      }
      return true
    })
  }, [routines, labFilter, teacherFilter, initialUser])

  const resolvedLabLabel = useMemo(() => {
    if (labFilter === 'all') return 'All Laboratories (Combined Master Routine)'
    const match = labs.find((l) => l.id === labFilter || l.name === labFilter)
    return match ? match.name : labFilter.toUpperCase()
  }, [labFilter, labs])

  const resolvedTeacherLabel = useMemo(() => {
    if (teacherFilter === 'all') return 'All Practical Faculty'
    if (teacherFilter === 'my_sessions') {
      return initialUser?.full_name ? `${initialUser.full_name} (Assigned Slots)` : 'My Assigned Slots'
    }
    return teacherFilter
  }, [teacherFilter, initialUser])

  const totalWeeklySessions = useMemo(() => {
    let count = 0
    for (const day of displayedDays) {
      if (studio.isRowExcluded(day.id)) continue
      if (isDayOff(day.id)) continue
      const dayInfo = weekDates.find((w) => w.dayKey === day.id)
      const isHoliday = dayInfo ? holidays.some((h) => isDateWithinHoliday(dayInfo.dateStr, h)) : false
      if (isHoliday) continue
      const seen = new Set<string>()
      for (const s of filteredRoutine) {
        if (s.dayKey !== day.id) continue
        if (s.specificDate && s.specificDate !== dayInfo?.dateStr) continue
        if (!s.id || seen.has(s.id)) continue
        seen.add(s.id)
        count++
      }
    }
    return count
  }, [displayedDays, weekDates, holidays, filteredRoutine, saturdayWeekend, sundayWeekend, studio])

  const weekScopeText =
    startDayInfo && endDayInfo
      ? `${startDayInfo.formattedEng} ? ${endDayInfo.formattedEng} (${startDayInfo.formattedNp} ? ${endDayInfo.formattedNp})`
      : `Academic Year ${currentBsYear} B.S.`

  return (
    <PrintLayout
      icon={CalendarDays}
      title="Weekly Laboratory Timetable & Practical Routine"
      subtitle="Official A4 Landscape master schedule register for laboratory notice boards and academic coordination."
      backHref="/schedules"
      backLabel="Back to Schedule"
      documentTitleBadge="WEEKLY LABORATORY TIMETABLE & PRACTICAL ROUTINE"
      headerAcademicYear={`${currentBsYear} B.S. / ${INSTITUTION_CONFIG.academicYear}`}
      signatureTier="3-tier"
      defaultOrientation="landscape"
      studio={studio}
      footerNote="Official Institutional Practical Routine ? Certified Timetable Copy"
      subHeaderBanner={
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded-lg bg-zinc-50 border border-zinc-300 text-[10px] print:text-[7.5pt] font-sans">
          <div>
            <span className="text-zinc-500 block font-mono text-[8.5px] uppercase">Facility Scope</span>
            <strong className="text-zinc-950 font-semibold">{resolvedLabLabel}</strong>
          </div>
          <div>
            <span className="text-zinc-500 block font-mono text-[8.5px] uppercase">Faculty Filter</span>
            <strong className="text-zinc-950 font-semibold">{resolvedTeacherLabel}</strong>
          </div>
          <div>
            <span className="text-zinc-500 block font-mono text-[8.5px] uppercase">Active Week Window</span>
            <strong className="text-zinc-950 font-mono">{weekScopeText}</strong>
          </div>
          <div>
            <span className="text-zinc-500 block font-mono text-[8.5px] uppercase">Scheduled Practicals</span>
            <strong className="text-zinc-950 font-mono">{totalWeeklySessions} Practical Sessions</strong>
          </div>
        </div>
      }
    >
      <div className="print-dense-table w-full overflow-visible border border-zinc-900 rounded-sm">
        <table ref={tableRef} className="w-full border-collapse table-fixed text-zinc-950 font-sans">
          <thead>
            <tr className="bg-zinc-100 border-b-2 border-zinc-900">
              {studio.visibleColumns.map((col, idx) => {
                if (col.id === 'day_col') {
                  return (
                    <StudioHeaderCell
                      key={col.id}
                      studio={studio}
                      col={col}
                      isFirst={idx === 0}
                  isLast={idx === studio.visibleColumns.length - 1}
                      tableRef={tableRef}
                      className="py-2 px-1.5 border-r border-zinc-400 font-mono text-[9px] print:text-[7.5pt] font-extrabold uppercase tracking-wider text-zinc-900"
                    >
                      DAY // {currentBsYear}
                    </StudioHeaderCell>
                  )
                }

                const slotId = col.id.replace('slot-', '')
                const slot = periods.find((p) => p.id === slotId)
                const isBreak =
                  Boolean((slot as any)?.isBreak) ||
                  slot?.name?.toLowerCase().includes('break') ||
                  slot?.name?.toLowerCase().includes('recess')

                return (
                  <StudioHeaderCell
                    key={col.id}
                    studio={studio}
                    col={col}
                    isFirst={idx === 0}
                  isLast={idx === studio.visibleColumns.length - 1}
                    tableRef={tableRef}
                    className={`py-1.5 px-1 border-r last:border-r-0 border-zinc-400 align-middle ${
                      isBreak ? 'bg-amber-50/70' : 'bg-zinc-100'
                    }`}
                  >
                    <div className="font-heading font-extrabold text-[9.5px] print:text-[7.5pt] text-zinc-950 leading-tight">
                      {slot?.name || col.label}
                    </div>
                    {slot?.label && (
                      <div className="font-mono text-[8px] print:text-[6.2pt] font-semibold text-zinc-600 mt-0.5 leading-tight">
                        {formatRangeTo12Hour(slot.label)}
                      </div>
                    )}
                  </StudioHeaderCell>
                )
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-zinc-400">
            {displayedDays.map((day) => {
              const isDayExcluded = studio.isRowExcluded(day.id)
              if (studio.hideExcludedOnScreen && isDayExcluded) return null

              const dayDateInfo = weekDates.find((w) => w.dayKey === day.id)
              const isWeekend = isDayOff(day.id)
              const dayHoliday = dayDateInfo
                ? holidays.find((h) => isDateWithinHoliday(dayDateInfo.dateStr, h))
                : null
              const isHoliday = Boolean(dayHoliday)

              const seenIds = new Set<string>()
              const daySessions = filteredRoutine.filter((s) => {
                if (s.dayKey !== day.id) return false
                if (s.specificDate && s.specificDate !== dayDateInfo?.dateStr) return false
                if (!s.id || seenIds.has(s.id)) return false
                seenIds.add(s.id)
                return true
              })

              const cells: Array<{
                key: string
                colSpan: number
                isBreak: boolean
                sessions: MasterRoutineItem[]
              }> = []

              let idx = 0
              while (idx < visiblePeriods.length) {
                const slot = visiblePeriods[idx]
                const isBreak =
                  Boolean((slot as any).isBreak) ||
                  slot.name?.toLowerCase().includes('break') ||
                  slot.name?.toLowerCase().includes('recess')

                const startingSessions = daySessions.filter((s) => s.slotId === slot.id)
                const maxSpan = startingSessions.reduce((acc, s) => {
                  const span = Math.max(1, s.span || 1)
                  return Math.min(visiblePeriods.length - idx, Math.max(acc, span))
                }, 1)

                const coveredIds = new Set<string>()
                const coveredSessions: MasterRoutineItem[] = []
                for (let offset = 0; offset < maxSpan; offset++) {
                  const targetSlot = visiblePeriods[idx + offset]
                  if (!targetSlot) continue
                  for (const s of daySessions) {
                    if (s.slotId === targetSlot.id && !coveredIds.has(s.id)) {
                      coveredIds.add(s.id)
                      coveredSessions.push(s)
                    }
                  }
                }

                cells.push({
                  key: `${day.id}-${slot.id}`,
                  colSpan: maxSpan,
                  isBreak,
                  sessions: coveredSessions,
                })
                idx += maxSpan
              }

              return (
                <tr
                  key={day.id}
                  className={`group break-inside-avoid transition-colors ${
                    isDayExcluded ? 'print:hidden opacity-40 bg-rose-50/40 line-through' : ''
                  }`}
                >
                  <td className="relative overflow-visible py-1.5 px-1.5 border-r border-zinc-400 bg-zinc-50/80 align-top">
                    <StudioRowToggleButton
                        studio={studio}
                        rowId={day.id}
                        orderedRowIds={orderedDayIds}
                        isExcluded={isDayExcluded}
                      />
                    <div className="min-w-0">
                        <div className="font-heading font-extrabold text-[10px] print:text-[8pt] text-zinc-950 leading-tight">
                          {day.label}
                        </div>
                        <div className="text-[8.5px] print:text-[6.8pt] text-zinc-600 font-medium leading-tight">
                          {day.nepaliName}
                        </div>
                        {dayDateInfo && (
                          <div className="mt-1 font-mono text-[8px] print:text-[6.3pt] font-bold text-zinc-800 leading-tight">
                            <div>{dayDateInfo.formattedNp}</div>
                            <div className="text-zinc-500 font-normal">{dayDateInfo.formattedEng}</div>
                          </div>
                        )}
                      </div>
                  </td>

                  {isWeekend || isHoliday ? (
                    <td
                      colSpan={Math.max(1, visiblePeriods.length)}
                      className="overflow-hidden py-2.5 px-3 text-center bg-zinc-50 text-zinc-700 font-mono text-[9px] print:text-[7.5pt] uppercase tracking-wider"
                    >
                      <strong>
                        {isHoliday
                          ? `GAZETTED INSTITUTIONAL HOLIDAY: ${(dayHoliday as any)?.name || (dayHoliday as any)?.title || 'Holiday'}`
                          : 'STATUTORY WEEKEND RECESS ? LABORATORY SESSIONS SUSPENDED'}
                      </strong>
                    </td>
                  ) : (
                    cells.map((cell) => (
                      <td
                        key={cell.key}
                        colSpan={cell.colSpan}
                        className={`overflow-hidden p-1 border-r last:border-r-0 border-zinc-300 align-top ${
                          cell.isBreak && cell.sessions.length === 0 ? 'bg-amber-50/40 text-center align-middle' : ''
                        }`}
                      >
                        {cell.sessions.length === 0 ? (
                          cell.isBreak ? (
                            <span className="font-mono text-[7.5px] print:text-[6pt] font-bold uppercase text-amber-800 tracking-wider">
                              RECESS
                            </span>
                          ) : (
                            <div className="min-h-[34px] print:min-h-[28px]" />
                          )
                        ) : (
                          <div className="space-y-1">
                            {cell.sessions.map((sess) => {
                              const activeSub = getSubForSession(sess.id, dayDateInfo?.dateStr || '')
                              const isSkipped = Boolean(sess.isSkipped || sess.status === 'skipped')
                              const isRequested = sess.status === 'requested'
                              const labCode = getShortLabCode(sess.labKey, sess.labCode, sess.lab)
                              const teacherName = activeSub
                                ? `${activeSub.substitute_teacher_name} (Sub)`
                                : sess.teacher

                              return (
                                <div
                                  key={sess.id}
                                  className={`p-1 rounded-[3px] border border-l-[2.5px] leading-tight ${
                                    isSkipped
                                      ? 'border-dashed border-zinc-400 bg-zinc-100 text-zinc-500 line-through'
                                      : isRequested
                                      ? 'border-dashed border-amber-600 bg-amber-50/70 text-zinc-950'
                                      : 'border-zinc-300 border-l-zinc-900 bg-white text-zinc-950'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-0.5">
                                    <span className="font-heading font-extrabold text-[8.5px] print:text-[6.8pt] truncate">
                                      {sess.subjectCode || sess.subjectTitle}
                                    </span>
                                    <span className="px-1 py-0 rounded text-[7.5px] print:text-[5.8pt] font-mono font-bold bg-zinc-100 border border-zinc-300 shrink-0">
                                      {formatGradeBadge(sess.grade)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-0.5 mt-0.5 pt-0.5 border-t border-zinc-200 text-[7.5px] print:text-[6pt]">
                                    <span className="truncate text-zinc-700">{teacherName}</span>
                                    <span className="font-mono font-bold uppercase text-zinc-900 shrink-0">
                                      {labCode}
                                    </span>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </td>
                    ))
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </PrintLayout>
  )
}
