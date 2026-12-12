'use client'

import React, { useState, useEffect, useTransition } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ClipboardList,
  RefreshCw,
  Plus,
  UserCheck,
} from 'lucide-react'
import {
  IncidentRecordItem,
  IncidentRecordFilters,
  IncidentSummaryMetrics,
} from '@/types/records'
import { getIncidentRecords } from '@/app/actions/records'
import { getActiveLabs } from '@/app/actions/logs'
import { createClient } from '@/lib/supabase/client'
import { fetchWithClientCache, invalidateCacheByPrefix } from '@/lib/cache/client-query-cache'
import { filtersToSearchParams, searchParamsToFilters } from '@/lib/report-spec/filter-codec'
import IncidentSummaryStrip from '@/components/records/incident-summary-strip'
import IncidentFilterBar from '@/components/records/incident-filter-bar'
import IncidentRecordsTable from '@/components/records/incident-records-table'
import IncidentDetailDrawer from '@/components/records/incident-detail-drawer'
import ReportIncidentModal from '@/components/dashboard/report-incident-modal'
import PageHeader from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

export default function IncidentRecordsPage() {
  const [isPending, startTransition] = useTransition()
  const [mounted, setMounted] = useState<boolean>(false)
  const [focusIncidentId, setFocusIncidentId] = useState<string | null>(null)

  const DEFAULT_FILTERS: IncidentRecordFilters = {
    academic_year_id: 'all',
    lab_id: 'all',
    severity: 'all',
    status: 'all',
    incident_type: 'all',
    search: '',
    page: 1,
    pageSize: 10,
  }

  const [filters, setFilters] = useState<IncidentRecordFilters>(DEFAULT_FILTERS)

  // Deterministic SSR defaults to prevent any hydration mismatch
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [incidents, setIncidents] = useState<IncidentRecordItem[]>([])
  const [metrics, setMetrics] = useState<IncidentSummaryMetrics>({
    totalIncidents: 0,
    openCount: 0,
    resolvedCount: 0,
    underRepairCount: 0,
    replacedCount: 0,
    escalatedCount: 0,
    minorCount: 0,
    moderateCount: 0,
    criticalCount: 0,
    averageTimeToResolveHours: null,
    averageTimeToResolveLabel: 'N/A',
  })
  const [userRole, setUserRole] = useState<string>('teacher')
  const [userId, setUserId] = useState<string>('')
  const [totalCount, setTotalCount] = useState<number>(0)
  const [totalPages, setTotalPages] = useState<number>(1)
  const [labs, setLabs] = useState<Array<{ id: string; name: string }>>([])
  const [academicYears, setAcademicYears] = useState<Array<{ id: string; name: string; isCurrent: boolean }>>([])

  const [selectedIncident, setSelectedIncident] = useState<IncidentRecordItem | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [isReportModalOpen, setIsReportModalOpen] = useState(false)

  const isPrivileged = ['super_admin', 'lab_incharge', 'hod', 'admin'].includes(userRole)

  useEffect(() => {
    setMounted(true)
    if (typeof window !== 'undefined' && window.location.search) {
      const sp = new URLSearchParams(window.location.search)
      const focus = sp.get('focusId')
      if (focus) setFocusIncidentId(focus)

      const parsed = searchParamsToFilters(sp)
      setFilters((prev) => ({
        ...prev,
        academic_year_id: (parsed as any).academic_year_id || prev.academic_year_id,
        lab_id: parsed.lab_id || prev.lab_id,
        severity: parsed.severity || prev.severity,
        status: parsed.status || prev.status,
        incident_type: (parsed as any).incident_type || (prev as any).incident_type,
        date_from: parsed.date_from || prev.date_from,
        date_to: parsed.date_to || prev.date_to,
        date: parsed.date || prev.date,
        equipment_name: parsed.equipment_name || prev.equipment_name,
        title: parsed.title || prev.title,
        teacher_name: parsed.teacher_name || prev.teacher_name,
        search: parsed.search || prev.search,
        page: parsed.page || prev.page,
        pageSize: parsed.pageSize || prev.pageSize,
        sortKey: parsed.sortKey || prev.sortKey,
        sortDirection: parsed.sortDirection || prev.sortDirection,
      }))
    }
  }, [])

  const formatIncidentItem = (raw: any): IncidentRecordItem => {
    return {
      id: raw.id,
      lab_id: raw.lab_id,
      schedule_id: raw.schedule_id || null,
      date: raw.date || new Date().toISOString().split('T')[0],
      session_label: raw.session_label || 'Practical Session',
      subject_name: raw.subject_name || 'Laboratory Session',
      subject_teacher_name: raw.subject_teacher_name || raw.reported_by || 'Faculty In-Charge',
      class_id: raw.class_id || null,
      batch_name: raw.batch_name || 'Class Practical',
      title: raw.title,
      circumstances: raw.circumstances || null,
      photo_url: raw.photo_url || null,
      incident_type: raw.incident_type || 'breakage',
      severity: raw.severity || 'minor',
      equipment_name: raw.equipment_name || 'Equipment',
      quantity: raw.quantity || 1,
      student_rolls: raw.student_rolls || null,
      involved_students: raw.involved_students || undefined,
      status: raw.status || 'reported',
      escalated_to_hod: Boolean(raw.escalated_to_hod),
      escalation_reason: raw.escalation_reason || null,
      escalated_at: raw.escalated_at || null,
      resolution_notes: raw.resolution_notes || null,
      resolved_by: raw.resolved_by || null,
      resolved_by_id: raw.resolved_by_id || null,
      resolved_at: raw.resolved_at || null,
      reported_by: raw.reported_by || 'Faculty In-Charge',
      reported_by_id: raw.reported_by_id || null,
      is_fined: Boolean(raw.is_fined),
      fine_amount: raw.fine_amount || 0,
      fine_paid: Boolean(raw.fine_paid),
      fine_receipt_no: raw.fine_receipt_no || null,
      created_at: raw.created_at || new Date().toISOString(),
      labs: raw.labs || {
        id: raw.lab_id,
        name: labs.find((lab) => lab.id === raw.lab_id)?.name || String(raw.lab_id),
        type: `${raw.lab_id}_lab`,
      },
      time_to_resolve_label:
        raw.time_to_resolve_label ||
        (raw.status === 'resolved'
          ? 'Resolved'
          : raw.status === 'under_repair'
          ? 'Under Repair'
          : raw.status === 'replaced'
          ? 'Replaced'
          : raw.status === 'escalated_to_hod'
          ? 'Escalated to HOD'
          : 'Active / Open'),
      time_to_resolve_hours: raw.time_to_resolve_hours || null,
    }
  }

  useEffect(() => {
    async function loadMasterData() {
      try {
        const labsData = await fetchWithClientCache(
          'master:active-labs',
          () => getActiveLabs(),
          { staleTimeMs: 300_000 }
        )
        if (Array.isArray(labsData)) setLabs(labsData)
      } catch (err) {
        console.error('Error fetching master labs:', err)
      }
    }
    loadMasterData()
  }, [])

  const fetchIncidents = (showLoader = true) => {
    startTransition(async () => {
      if (showLoader) setIsLoading(true)
      try {
        const cacheKey = `incidents:records:${JSON.stringify(filters)}`
        const res = await fetchWithClientCache(
          cacheKey,
          () => getIncidentRecords(filters),
          { staleTimeMs: 30_000 }
        )
        if (res.success) {
          const seen = new Set<string>()
          const deduped: IncidentRecordItem[] = []
          for (const item of res.incidents) {
            if (item && item.id && !seen.has(item.id)) {
              seen.add(item.id)
              deduped.push(item)
            }
          }
          setIncidents(deduped)
          setMetrics(res.metrics)
          setTotalCount(res.totalCount || deduped.length)
          setTotalPages(res.totalPages || 1)
          setUserRole(res.userRole)
          if (res.userId) setUserId(res.userId)
          if (res.academicYears) setAcademicYears(res.academicYears)

          if (focusIncidentId) {
            const match = deduped.find((i) => i.id === focusIncidentId)
            if (match) {
              setSelectedIncident(match)
              setIsDrawerOpen(true)
              setFocusIncidentId(null)
            }
          }
        }
      } catch (err) {
        console.error('Error fetching incident records:', err)
      } finally {
        if (showLoader) setIsLoading(false)
      }
    })
  }

  useEffect(() => {
    const handler = setTimeout(() => {
      fetchIncidents(true)
      if (typeof window !== 'undefined') {
        const params = filtersToSearchParams(filters)
        const queryStr = params.toString()
        const newUrl = queryStr ? `${window.location.pathname}?${queryStr}` : window.location.pathname
        window.history.replaceState(null, '', newUrl)
      }
    }, 200)

    return () => clearTimeout(handler)
  }, [filters])

  const handleFiltersChange = (newFilters: Partial<IncidentRecordFilters>) => {
    setFilters((prev) => ({
      ...prev,
      ...newFilters,
    }))
  }

  useEffect(() => {
    const handleIncidentEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{
        action?: string
        incidentId?: string
        incident?: any
        updates?: any
      }>
      const detail = customEvent?.detail

      if (detail?.incident && (detail.action === 'created' || !detail.action)) {
        const formatted = formatIncidentItem(detail.incident)
        setIncidents((prev) => {
          const filtered = prev.filter((i) => i.id !== formatted.id)
          return [formatted, ...filtered]
        })
        setTotalCount((c) => c + 1)
        setMetrics((m) => ({
          ...m,
          totalIncidents: m.totalIncidents + 1,
          openCount: m.openCount + 1,
          minorCount: detail.incident.severity === 'minor' ? m.minorCount + 1 : m.minorCount,
          moderateCount: detail.incident.severity === 'moderate' ? m.moderateCount + 1 : m.moderateCount,
          criticalCount: detail.incident.severity === 'major_critical' ? m.criticalCount + 1 : m.criticalCount,
        }))
      } else if (detail?.incidentId && detail?.updates) {
        setIncidents((prev) =>
          prev.map((i) => (i.id === detail.incidentId ? { ...i, ...detail.updates } : i))
        )
      }

      invalidateCacheByPrefix('incidents')
      getIncidentRecords(filters).then((res) => {
        if (res.success) {
          setIncidents(res.incidents)
          setMetrics(res.metrics)
          setTotalCount(res.totalCount || res.incidents.length)
          setTotalPages(res.totalPages || 1)
        }
      }).catch(() => {})
    }

    window.addEventListener('incidents-updated', handleIncidentEvent)
    window.addEventListener('new-incident-broadcast', handleIncidentEvent)

    let channel: any = null
    let supabaseClient: any = null
    if (Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)) {
      try {
        supabaseClient = createClient()
        channel = supabaseClient
          .channel(`register-incidents-${Math.random().toString(36).slice(2, 8)}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'lab_incidents' }, () => {
            invalidateCacheByPrefix('incidents')
            getIncidentRecords(filters).then((res) => {
              if (res.success) {
                setIncidents(res.incidents)
                setMetrics(res.metrics)
                setTotalCount(res.totalCount || res.incidents.length)
                setTotalPages(res.totalPages || 1)
              }
            }).catch(() => {})
          })
          .subscribe()
      } catch {}
    }

    return () => {
      window.removeEventListener('incidents-updated', handleIncidentEvent)
      window.removeEventListener('new-incident-broadcast', handleIncidentEvent)
      if (supabaseClient && channel) {
        supabaseClient.removeChannel(channel)
      }
    }
  }, [filters])

  const handleResetFilters = () => {
    setFilters({
      academic_year_id: 'all',
      lab_id: 'all',
      severity: 'all',
      status: 'all',
      incident_type: 'all',
      search: '',
      date_from: '',
      date_to: '',
      date: '',
      equipment_name: '',
      title: '',
      teacher_name: '',
      page: 1,
      pageSize: 10,
    })
  }

  const handleSelectIncident = (inc: IncidentRecordItem) => {
    setSelectedIncident(inc)
    setIsDrawerOpen(true)
  }

  return (
    <div className="space-y-6 w-full pb-16 font-sans animate-in fade-in duration-200">
      <PageHeader
        title="Laboratory Incident & Damage Register"
        subtitle={
          isPrivileged
            ? 'Institutional equipment breakages, repair triage, and HOD escalation register'
            : 'Your reported laboratory incidents, breakages, and resolution status'
        }
        icon={AlertTriangle}
        iconColor="text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200/60 dark:border-indigo-800/60"
        breadcrumbs={
          isPrivileged
            ? [
                { label: 'Practical Records', href: '/records' },
                { label: 'Incident Register' },
              ]
            : [{ label: 'My Incident Register' }]
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {mounted && !isPrivileged && (
              <Badge className="h-8 px-3 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25 font-mono text-[11px] gap-1.5">
                <UserCheck className="h-3.5 w-3.5" />
                <span>Teacher Scope: My Incidents</span>
              </Badge>
            )}

            {mounted && isPrivileged && (
              <Link href="/records">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 px-3.5 rounded-xl border-zinc-200 dark:border-zinc-800 text-xs font-mono font-medium hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 gap-2 cursor-pointer"
                >
                  <ClipboardList className="h-3.5 w-3.5" />
                  <span>Practical Records</span>
                </Button>
              </Link>
            )}

            <Button
              size="sm"
              onClick={() => setIsReportModalOpen(true)}
              className="h-9 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold gap-1.5 shadow-xs transition-transform active:scale-95 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Report Damage</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                invalidateCacheByPrefix('incidents')
                fetchIncidents(true)
              }}
              disabled={!mounted || isPending || isLoading}
              className="h-9 w-9 p-0 rounded-xl border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
              title="Refresh Incident Registry"
            >
              <RefreshCw className={`h-4 w-4 ${mounted && isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        }
      />

      <IncidentSummaryStrip metrics={metrics} isLoading={!mounted || isLoading || isPending} />

      <IncidentFilterBar
        filters={filters}
        onFiltersChange={setFilters}
        onReset={handleResetFilters}
        labs={labs}
        academicYears={academicYears}
      />

      <IncidentRecordsTable
        incidents={incidents}
        filters={filters}
        onSelectIncident={handleSelectIncident}
        totalCount={totalCount}
        page={filters.page || 1}
        pageSize={filters.pageSize || 10}
        totalPages={totalPages}
        onFiltersChange={handleFiltersChange}
        labs={labs}
        userRole={userRole}
        userName={userId}
        isLoading={!mounted || isLoading || isPending}
      />

      <IncidentDetailDrawer
        incident={selectedIncident}
        isOpen={isDrawerOpen}
        onClose={() => {
          setIsDrawerOpen(false)
          setSelectedIncident(null)
        }}
        onSuccess={() => {
          invalidateCacheByPrefix('incidents')
          fetchIncidents(true)
        }}
        userRole={userRole}
      />

      <ReportIncidentModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        defaultLabId="comp"
        onSuccess={() => {
          invalidateCacheByPrefix('incidents')
          fetchIncidents(true)
          setIsReportModalOpen(false)
        }}
      />
    </div>
  )
}
