'use client'

import React, { useState, useEffect, useTransition } from 'react'
import Link from 'next/link'
import {
  ClipboardList,
  AlertTriangle,
  Sparkles,
  Printer,
  ShieldCheck,
  RefreshCw,
  Plus,
  HelpCircle,
} from 'lucide-react'
import {
  PracticalGroupedSection,
  PracticalRecordFilters,
  PracticalGroupingKey,
  PracticalSummaryMetrics,
} from '@/types/records'
import { getPracticalRecords } from '@/app/actions/records'
import { getActiveLabs, getTeachers } from '@/app/actions/logs'
import { getCachedData, setCachedData, fetchWithClientCache } from '@/lib/cache/client-query-cache'
import { filtersToSearchParams, searchParamsToFilters } from '@/lib/report-spec/filter-codec'
import PracticalSummaryStrip from '@/components/records/practical-summary-strip'
import PracticalFilterBar from '@/components/records/practical-filter-bar'
import PracticalRecordsTable from '@/components/records/practical-records-table'
import SyllabusProgress from '@/components/dashboard/syllabus-progress'
import { Button } from '@/components/ui/button'
import PageHeader from '@/components/layout/page-header'

export default function PracticalRecordsPage() {
  const [isPending, startTransition] = useTransition()
  const [mounted, setMounted] = useState<boolean>(false)

  // Filters and Grouping State (deterministic SSR defaults to guarantee 0 hydration mismatch)
  const DEFAULT_FILTERS: PracticalRecordFilters = {
    academic_year_id: 'all',
    lab_id: 'all',
    batch_group: 'all',
    subject_name: 'all',
    teacher_id: 'all',
    status: 'all',
    search: '',
    page: 1,
    pageSize: 10,
    sortKey: 'date',
    sortDirection: 'desc',
  }

  const [filters, setFilters] = useState<PracticalRecordFilters>(DEFAULT_FILTERS)
  const [groupBy, setGroupBy] = useState<PracticalGroupingKey>('none')

  // Deterministic state (identical on server and initial client render to guarantee 0 hydration mismatch)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [sections, setSections] = useState<PracticalGroupedSection[]>([])
  const [metrics, setMetrics] = useState<PracticalSummaryMetrics>({
    totalSessions: 0,
    conductedSessions: 0,
    skippedSessions: 0,
    totalPresent: 0,
    totalEnrolled: 0,
    averageAttendancePct: 0,
  })
  const [totalCount, setTotalCount] = useState<number>(0)
  const [totalPages, setTotalPages] = useState<number>(1)
  const [userRole, setUserRole] = useState<string>('teacher')
  const [userName, setUserName] = useState<string>('')
  const [userScope, setUserScope] = useState<any>(null)
  const [labs, setLabs] = useState<Array<{ id: string; name: string }>>([])
  const [teachers, setTeachers] = useState<Array<{ id: string; full_name: string }>>([])
  const [academicYears, setAcademicYears] = useState<Array<{ id: string; name: string; isCurrent: boolean }>>([])
  const [activeAcademicYearId, setActiveAcademicYearId] = useState<string | null>(null)

  // Client-side mount & URL search param hydration
  useEffect(() => {
    setMounted(true)
    let currentFilters = DEFAULT_FILTERS
    if (typeof window !== 'undefined' && window.location.search) {
      const parsed = searchParamsToFilters(new URLSearchParams(window.location.search))
      currentFilters = {
        ...DEFAULT_FILTERS,
        academic_year_id: parsed.academic_year_id || DEFAULT_FILTERS.academic_year_id,
        lab_id: parsed.lab_id || DEFAULT_FILTERS.lab_id,
        batch_group: parsed.batch_group || DEFAULT_FILTERS.batch_group,
        subject_name: parsed.subject_name || DEFAULT_FILTERS.subject_name,
        teacher_id: parsed.teacher_id || DEFAULT_FILTERS.teacher_id,
        status: parsed.status || DEFAULT_FILTERS.status,
        search: parsed.search || DEFAULT_FILTERS.search,
        page: parsed.page || DEFAULT_FILTERS.page,
        pageSize: parsed.pageSize || DEFAULT_FILTERS.pageSize,
        sortKey: parsed.sortKey || DEFAULT_FILTERS.sortKey,
        sortDirection: parsed.sortDirection || DEFAULT_FILTERS.sortDirection,
        date_from: parsed.date_from || '',
        date_to: parsed.date_to || '',
        date: parsed.date || '',
        period_label: parsed.period_label || '',
        remarks: parsed.remarks || '',
        teacher_name: parsed.teacher_name || '',
      }
      setFilters(currentFilters)
    }

    // Hydrate master data and records from client cache if available
    const cachedLabs = getCachedData<Array<{ id: string; name: string }>>('master:active-labs')
    if (cachedLabs) setLabs(cachedLabs)
    const cachedTeachers = getCachedData<Array<{ id: string; full_name: string }>>('master:active-teachers')
    if (cachedTeachers) setTeachers(cachedTeachers)

    const initialKey = `records:list:${JSON.stringify(currentFilters)}:${groupBy}`
    const initialCached = getCachedData<any>(initialKey)
    if (initialCached) {
      setSections(initialCached.sections || [])
      setMetrics(initialCached.metrics || {
        totalSessions: 0,
        conductedSessions: 0,
        skippedSessions: 0,
        totalPresent: 0,
        totalEnrolled: 0,
        averageAttendancePct: 0,
      })
      setTotalCount(initialCached.totalCount || 0)
      setTotalPages(initialCached.totalPages || 1)
      setUserRole(initialCached.userRole || 'teacher')
      if (initialCached.userName) setUserName(initialCached.userName)
      if (initialCached.userScope) setUserScope(initialCached.userScope)
      if (initialCached.academicYears) setAcademicYears(initialCached.academicYears)
      if (initialCached.activeAcademicYearId) setActiveAcademicYearId(initialCached.activeAcademicYearId)
      setIsLoading(false)
    }
  }, [])

  // Initial load of master labs and teachers
  useEffect(() => {
    async function loadMasterData() {
      try {
        const [activeLabs, activeTeachers] = await Promise.all([
          fetchWithClientCache('master:active-labs', () => getActiveLabs(), { staleTimeMs: 300_000 }),
          fetchWithClientCache('master:active-teachers', () => getTeachers(), { staleTimeMs: 300_000 }),
        ])
        if (Array.isArray(activeLabs)) setLabs(activeLabs)
        if (Array.isArray(activeTeachers)) setTeachers(activeTeachers)
      } catch (err) {
        console.warn('Failed to load labs/teachers:', err)
      }
    }
    loadMasterData()
  }, [])

  // Fetch records whenever filters or grouping change
  const fetchRecords = () => {
    setIsLoading(true)
    startTransition(async () => {
      try {
        const cacheKey = `records:list:${JSON.stringify(filters)}:${groupBy}`
        const res = await fetchWithClientCache(
          cacheKey,
          () => getPracticalRecords(filters, groupBy),
          { staleTimeMs: 60_000 }
        )
        if (res.success) {
          setSections(res.sections)
          setMetrics(res.metrics)
          setTotalCount(res.totalCount)
          setTotalPages(res.totalPages || 1)
          setUserRole(res.userRole)
          if (res.userName) setUserName(res.userName)
          if (res.userScope) setUserScope(res.userScope)
          if (res.academicYears) setAcademicYears(res.academicYears)
          if (res.activeAcademicYearId) setActiveAcademicYearId(res.activeAcademicYearId)
        }
      } catch (err) {
        console.error('Error fetching practical records:', err)
      } finally {
        setIsLoading(false)
      }
    })
  }

  useEffect(() => {
    const handler = setTimeout(() => {
      fetchRecords()

      // Sync URL search params with current filters without reloading
      if (typeof window !== 'undefined') {
        const params = filtersToSearchParams({
          ...filters,
          groupBy: groupBy !== 'none' ? groupBy : undefined,
        })
        const newUrl = `${window.location.pathname}?${params.toString()}`
        window.history.replaceState(null, '', newUrl)
      }
    }, 300)

    return () => clearTimeout(handler)
  }, [filters, groupBy])

  const handleFiltersChange = (newFilters: Partial<PracticalRecordFilters>) => {
    setFilters((prev) => ({
      ...prev,
      ...newFilters,
    }))
  }

  const handleResetFilters = () => {
    setFilters({
      academic_year_id: 'all',
      lab_id: 'all',
      batch_group: 'all',
      subject_name: 'all',
      teacher_id: 'all',
      status: 'all',
      search: '',
      date_from: '',
      date_to: '',
      date: '',
      period_label: '',
      remarks: '',
      teacher_name: '',
      page: 1,
      pageSize: 10,
    })
    setGroupBy('none')
  }

  return (
    <div className="space-y-6 w-full pb-16 font-sans animate-in fade-in duration-200">
      {/* Unified Page Header */}
      <PageHeader
        title="Practical Records & Verification"
        subtitle="Verified practical experiment logs, attendance, and syllabus tracking"
        icon={ClipboardList}
        iconColor="text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200/60 dark:border-emerald-800/60"
        breadcrumbs={[{ label: 'Practical Records' }]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Link href="/records/new">
              <Button
                size="sm"
                className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-sans text-xs font-semibold gap-1.5 shadow-xs border border-emerald-500/30 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Record Practical</span>
              </Button>
            </Link>

            <Link href="/records/incidents">
              <Button
                variant="outline"
                size="sm"
                className="h-9 px-3.5 rounded-xl border-zinc-200 dark:border-zinc-800 text-xs font-mono font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 gap-2 cursor-pointer"
              >
                <AlertTriangle className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
                <span>Incident Register</span>
              </Button>
            </Link>

            <Button
              variant="outline"
              size="sm"
              onClick={fetchRecords}
              disabled={isPending}
              className="h-9 px-3 rounded-xl border-zinc-200 dark:border-zinc-800 text-xs font-mono text-zinc-600 dark:text-zinc-300 gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isPending ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </Button>

            <Link
              href="/guide?chapter=visual-logbook"
              className="hidden sm:inline-flex items-center gap-1 h-9 px-2.5 rounded-xl text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 bg-zinc-100/80 dark:bg-zinc-800/70 border border-zinc-200 dark:border-zinc-800 transition-colors"
            >
              <HelpCircle className="h-3.5 w-3.5 text-indigo-500" />
              <span>Guide</span>
            </Link>
          </div>
        }
      />

      {/* Module C: Analytics Summary Strip */}
      <PracticalSummaryStrip metrics={metrics} isLoading={!mounted || isLoading || isPending} />

      {/* Curriculum Syllabus Progress & Quota Tracking */}
      <SyllabusProgress />

      {/* Module A1: Filter and Grouping Bar */}
      <PracticalFilterBar
        filters={filters}
        groupBy={groupBy}
        onFiltersChange={setFilters}
        onGroupByChange={setGroupBy}
        onReset={handleResetFilters}
        labs={labs}
        teachers={teachers}
        academicYears={academicYears}
        activeAcademicYearId={activeAcademicYearId}
        userRole={userRole}
        userName={userName}
        userScope={userScope}
      />

      {/* Module A1 & A2: Filterable, Segmentable Table with Grouping, Actions & Exports */}
      <PracticalRecordsTable
        sections={sections}
        filters={filters}
        groupBy={groupBy}
        totalCount={totalCount}
        page={filters.page || 1}
        pageSize={filters.pageSize || 10}
        totalPages={totalPages}
        onFiltersChange={handleFiltersChange}
        userRole={userRole}
        userName={userName}
        userScope={userScope}
        onRecordUpdated={fetchRecords}
        isLoading={!mounted || isLoading || isPending}
      />
    </div>
  )
}
