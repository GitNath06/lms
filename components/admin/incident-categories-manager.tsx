'use client'

import React, { useState, useMemo } from 'react'
import {
  AlertTriangle,
  Plus,
  Edit3,
  Trash2,
  ShieldAlert,
  Search,
  CheckCircle2,
  Archive,
  Eye,
  EyeOff,
  Filter,
  Loader2,
  Tag,
  Monitor,
} from 'lucide-react'
import { IncidentCategoryItem, LabFacilityItem } from '@/hooks/use-infrastructure-state'
import {
  getIssueCategories,
  manageIssueCategory,
} from '@/app/actions/workstations'
import type { IssueCategoryRow } from '@/types/database'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { recordClientAuditEvent } from '@/app/actions/audit'

interface IncidentCategoriesManagerProps {
  categories?: IncidentCategoryItem[]
  isEditModeUnlocked: boolean
  onAddCategory?: (cat: IncidentCategoryItem) => void
  onUpdateCategory?: (id: string, updates: Partial<IncidentCategoryItem>) => void
  onDeleteCategory?: (id: string) => void
  onDeactivateCategory?: (id: string) => void
  onResetCategories?: () => void
  labs: LabFacilityItem[]
  historicalIncidents?: Array<{ id: string; incident_type?: string; title?: string }>
  triggerToast: (msg: string) => void
}

export function IncidentCategoriesManager({
  isEditModeUnlocked,
  labs,
  historicalIncidents = [],
  triggerToast,
}: IncidentCategoriesManagerProps) {
  const [dbCategories, setDbCategories] = useState<IssueCategoryRow[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const loadCategories = React.useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await getIssueCategories({ activeOnly: false })
      if (res.success && res.data) {
        setDbCategories(res.data)
      }
    } catch (e) {
      console.error('Failed to load issue categories from PostgreSQL:', e)
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    loadCategories()
  }, [loadCategories])

  const [searchQuery, setSearchQuery] = useState('')
  const [labFilter, setLabFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'archived'>('all')
  const [includeStudentOnly, setIncludeStudentOnly] = useState(false)

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingRow, setEditingRow] = useState<IssueCategoryRow | null>(null)
  const [formName, setFormName] = useState('')
  const [formChannel, setFormChannel] = useState<'lab_incident' | 'both' | 'student_terminal'>('lab_incident')
  const [formSeverity, setFormSeverity] = useState<'minor' | 'moderate' | 'major_critical'>('moderate')
  const [formTargetLabs, setFormTargetLabs] = useState<string[]>(['all'])
  const [formQuickItemsText, setFormQuickItemsText] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)

  // Confirmation / Safety Dialog State
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean
    title: string
    description: string
    isReferenced: boolean
    onConfirm: () => Promise<void>
  }>({
    isOpen: false,
    title: '',
    description: '',
    isReferenced: false,
    onConfirm: async () => {},
  })
  const [isConfirming, setIsConfirming] = useState(false)

  const handleConfirmAction = async () => {
    setIsConfirming(true)
    try {
      await confirmDialog.onConfirm()
    } finally {
      setIsConfirming(false)
    }
  }

  const filteredCategories = useMemo(() => {
    return dbCategories.filter((row) => {
      const ch = row.channel || 'student_terminal'
      if (!includeStudentOnly && ch === 'student_terminal') return false

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const match =
          row.name.toLowerCase().includes(q) ||
          (row.description || '').toLowerCase().includes(q) ||
          (row.quick_items || []).some((item) => item.toLowerCase().includes(q))
        if (!match) return false
      }

      if (labFilter !== 'all') {
        const targets = Array.isArray(row.target_labs) && row.target_labs.length > 0 ? row.target_labs : ['all']
        if (!targets.includes('all') && !targets.includes(labFilter)) return false
      }

      if (statusFilter === 'active' && !row.is_active) return false
      if (statusFilter === 'archived' && row.is_active) return false

      return true
    })
  }, [dbCategories, includeStudentOnly, searchQuery, labFilter, statusFilter])

  const handleOpenAdd = () => {
    setEditingRow(null)
    setFormName('')
    setFormChannel('lab_incident')
    setFormSeverity('moderate')
    setFormTargetLabs(labFilter !== 'all' ? [labFilter] : ['all'])
    setFormQuickItemsText('')
    setFormDescription('')
    setModalError(null)
    setIsModalOpen(true)
  }

  const handleOpenEdit = (row: IssueCategoryRow) => {
    setEditingRow(row)
    setFormName(row.name)
    setFormChannel((row.channel as any) || 'lab_incident')
    setFormSeverity(
      row.default_severity === 'critical'
        ? 'major_critical'
        : row.default_severity === 'high' || row.default_severity === 'medium'
        ? 'moderate'
        : 'minor'
    )
    setFormTargetLabs(Array.isArray(row.target_labs) && row.target_labs.length > 0 ? row.target_labs : ['all'])
    setFormQuickItemsText(Array.isArray(row.quick_items) ? row.quick_items.join(', ') : '')
    setFormDescription(row.description || '')
    setModalError(null)
    setIsModalOpen(true)
  }

  const toggleTargetLab = (labId: string) => {
    if (labId === 'all') {
      setFormTargetLabs(['all'])
      return
    }
    setFormTargetLabs((prev) => {
      const withoutAll = prev.filter((id) => id !== 'all')
      const exists = withoutAll.includes(labId)
      const next = exists ? withoutAll.filter((id) => id !== labId) : [...withoutAll, labId]
      return next.length === 0 ? ['all'] : next
    })
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isEditModeUnlocked) return

    const mappedSeverity =
      formSeverity === 'major_critical' ? 'critical' : formSeverity === 'moderate' ? 'medium' : 'low'
    const parsedQuickItems = formQuickItemsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    setIsSubmitting(true)
    setModalError(null)

    try {
      if (editingRow) {
        const res = await manageIssueCategory('update', {
          id: editingRow.id,
          name: formName.trim(),
          channel: formChannel,
          target_labs: formTargetLabs,
          default_severity: mappedSeverity,
          description: formDescription.trim() || null,
          quick_items: parsedQuickItems,
        })

        if (!res.success || res.error) {
          setModalError(res.error || 'Failed to update category.')
          return
        }

        await loadCategories()

        recordClientAuditEvent({
          action: 'UPDATE',
          entityType: 'incident_category',
          entityId: editingRow.id,
          entityLabel: formName.trim(),
          before: editingRow,
          after: res.data,
        }).catch(() => {})

        setIsModalOpen(false)
        setEditingRow(null)
        triggerToast('Category "' + formName.trim() + '" updated in PostgreSQL.')
      } else {
        const res = await manageIssueCategory('create', {
          name: formName.trim(),
          type: formSeverity === 'major_critical' ? 'other' : 'hardware',
          default_severity: mappedSeverity,
          color: formSeverity === 'major_critical' ? '#EF4444' : formSeverity === 'moderate' ? '#F59E0B' : '#6366F1',
          icon: 'AlertTriangle',
          is_active: true,
          sort_order: dbCategories.length + 1,
          channel: formChannel,
          target_labs: formTargetLabs,
          description: formDescription.trim() || null,
          quick_items: parsedQuickItems,
        })

        if (!res.success || res.error) {
          setModalError(res.error || 'Failed to create category.')
          return
        }

        await loadCategories()

        recordClientAuditEvent({
          action: 'CREATE',
          entityType: 'incident_category',
          entityId: res.data?.id || 'new',
          entityLabel: formName.trim(),
          after: res.data,
        }).catch(() => {})

        setIsModalOpen(false)
        setEditingRow(null)
        triggerToast('Category "' + formName.trim() + '" created and live across all labs.')
      }
    } catch (err: any) {
      setModalError(err?.message || 'Failed to save classification')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteRequest = (row: IssueCategoryRow) => {
    if (!isEditModeUnlocked) return

    const references = historicalIncidents.filter(
      (inc) => inc.incident_type === row.id || inc.incident_type === row.name
    )

    setConfirmDialog({
      isOpen: true,
      title: references.length > 0 ? 'Archive Category: ' + row.name : 'Remove Category: ' + row.name,
      description:
        references.length > 0
          ? 'This category is linked to ' + references.length + ' historical incident record(s). It will be archived (hidden from reporting forms) while preserving past logs.'
          : 'Remove "' + row.name + '"? If linked to workstation tickets, it will be safely archived automatically.',
      isReferenced: references.length > 0,
      onConfirm: async () => {
        await manageIssueCategory('delete', { id: row.id })
        await loadCategories()
        recordClientAuditEvent({
          action: 'DELETE',
          entityType: 'incident_category',
          entityId: row.id,
          entityLabel: row.name,
          before: row,
        }).catch(() => {})
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }))
        triggerToast('Category "' + row.name + '" removed/archived.')
      },
    })
  }

  const handleToggleActive = async (row: IssueCategoryRow) => {
    if (!isEditModeUnlocked) return
    const nextActive = !row.is_active
    await manageIssueCategory('update', { id: row.id, is_active: nextActive })
    await loadCategories()
    recordClientAuditEvent({
      action: 'UPDATE',
      entityType: 'incident_category',
      entityId: row.id,
      entityLabel: row.name,
      before: { is_active: row.is_active },
      after: { is_active: nextActive },
    }).catch(() => {})
    triggerToast('"' + row.name + '" is now ' + (nextActive ? 'Active' : 'Archived') + '.')
  }

  const previewChips = formQuickItemsText
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  return (
    <Card className="border border-zinc-200 dark:border-zinc-800 shadow-2xs overflow-hidden">
      <CardHeader className="p-4 px-5 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <CardTitle className="text-sm font-bold text-zinc-950 dark:text-white flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Lab Incident Categories &amp; 1-Tap Chips
          </CardTitle>
          <CardDescription className="text-xs text-zinc-500 mt-0.5">
            Live PostgreSQL categories shown in Teacher Incident Reports &amp; Session Damage tabs (separated from Student Terminal OS issues)
          </CardDescription>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            size="sm"
            disabled={!isEditModeUnlocked}
            onClick={handleOpenAdd}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs h-8 gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Category</span>
          </Button>
        </div>
      </CardHeader>

      {/* Filter and Search Bar */}
      <div className="p-3 px-5 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/30 dark:bg-zinc-900/20 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
          <Input
            placeholder="Search categories or quick chips..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-8 pl-8 text-xs font-sans"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-400 cursor-pointer mr-2">
            <input
              type="checkbox"
              checked={includeStudentOnly}
              onChange={(e) => setIncludeStudentOnly(e.target.checked)}
              className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Show Student-Terminal-only</span>
          </label>

          <div className="flex items-center gap-1 text-zinc-500 text-[11px] font-medium shrink-0">
            <Filter className="h-3 w-3" />
            <span>Lab:</span>
          </div>
          <Select
            value={labFilter}
            onChange={(e) => setLabFilter(e.target.value)}
            className="h-8 text-xs font-sans w-36"
          >
            <option value="all">All Labs</option>
            {labs.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </Select>

          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="h-8 text-xs font-sans w-28"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </Select>
        </div>
      </div>

      <CardContent className="p-0 overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900/80 text-zinc-600 dark:text-zinc-400 font-bold uppercase text-[10.5px]">
              <th className="py-3 px-4">Category &amp; Channel</th>
              <th className="py-3 px-4">Default Severity</th>
              <th className="py-3 px-4">Assigned Labs</th>
              <th className="py-3 px-4">1-Tap Equipment Chips</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-zinc-500 dark:text-zinc-400">
                  <div className="flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                    <span>Loading categories from PostgreSQL...</span>
                  </div>
                </td>
              </tr>
            ) : filteredCategories.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-zinc-500 dark:text-zinc-400">
                  No categories match the current filters.
                </td>
              </tr>
            ) : (
              filteredCategories.map((row) => {
                const targets = Array.isArray(row.target_labs) && row.target_labs.length > 0 ? row.target_labs : ['all']
                const chips = Array.isArray(row.quick_items) ? row.quick_items : []

                return (
                  <tr
                    key={row.id}
                    className={
                      'hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40 transition-colors ' +
                      (!row.is_active ? 'opacity-60 bg-zinc-50/40 dark:bg-zinc-900/20' : '')
                    }
                  >
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-bold text-zinc-950 dark:text-white text-xs">{row.name}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {row.channel === 'both' ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[10px] font-semibold">
                            <Monitor className="h-2.5 w-2.5" />
                            Lab Incident + Student Terminal
                          </span>
                        ) : row.channel === 'student_terminal' ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 text-[10px] font-semibold">
                            Student Terminal Only
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[10px] font-semibold">
                            Teacher Lab Incident
                          </span>
                        )}
                      </div>
                      {row.description && (
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-1">
                          {row.description}
                        </p>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={
                          'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ' +
                          (row.default_severity === 'critical'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30'
                            : row.default_severity === 'high' || row.default_severity === 'medium'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30')
                        }
                      >
                        {row.default_severity === 'critical' && <AlertTriangle className="h-3 w-3" />}
                        {row.default_severity === 'critical'
                          ? 'Critical'
                          : row.default_severity === 'high' || row.default_severity === 'medium'
                          ? 'Moderate'
                          : 'Minor'}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {targets.includes('all') ? (
                          <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold text-[10.5px]">
                            All Labs
                          </span>
                        ) : (
                          targets.map((tid) => {
                            const found = labs.find((l) => l.id === tid)
                            return (
                              <span
                                key={tid}
                                className="px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 font-semibold text-[10.5px]"
                              >
                                {found ? found.name : tid.toUpperCase()}
                              </span>
                            )
                          })
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-4 max-w-xs">
                      {chips.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {chips.map((chip) => (
                            <span
                              key={chip}
                              className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800/90 text-zinc-700 dark:text-zinc-300 text-[10.5px] font-medium"
                            >
                              {chip}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[11px] text-zinc-400 italic">No presets</span>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      {row.is_active ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500">
                          <Archive className="h-3.5 w-3.5" />
                          Archived
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!isEditModeUnlocked}
                          onClick={() => handleOpenEdit(row)}
                          className="h-7 px-2.5 text-xs font-semibold cursor-pointer"
                        >
                          <Edit3 className="h-3 w-3 mr-1" />
                          Edit
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!isEditModeUnlocked}
                          onClick={() => handleToggleActive(row)}
                          title={row.is_active ? 'Archive category' : 'Reactivate category'}
                          className="h-7 px-2 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                        >
                          {row.is_active ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!isEditModeUnlocked}
                          onClick={() => handleDeleteRequest(row)}
                          className="h-7 px-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </CardContent>

      {/* --- ADD / EDIT CATEGORY MODAL --- */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150 select-none font-sans">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-4 animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <h3 className="text-sm font-bold text-zinc-950 dark:text-white flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-indigo-500" />
                <span>{editingRow ? 'Edit Incident Category' : 'Add Lab Incident Category'}</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false)
                  setEditingRow(null)
                }}
                className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 text-xs cursor-pointer"
              >
                &#x2715;
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5 text-xs">
              {modalError && (
                <div className="p-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="space-y-1">
                <label className="font-bold text-zinc-700 dark:text-zinc-300">Category Name *</label>
                <Input
                  required
                  placeholder="e.g. Projector / Smart Panel Fault"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="h-9 text-xs font-sans"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-zinc-700 dark:text-zinc-300">Where It Appears</label>
                  <Select
                    value={formChannel}
                    onChange={(e) => setFormChannel(e.target.value as any)}
                    className="h-9 text-xs font-sans"
                  >
                    <option value="lab_incident">Teacher Lab Incident Only</option>
                    <option value="both">Both Teacher &amp; Student Terminal</option>
                    <option value="student_terminal">Student Terminal Only</option>
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-zinc-700 dark:text-zinc-300">Default Severity</label>
                  <Select
                    value={formSeverity}
                    onChange={(e) => setFormSeverity(e.target.value as any)}
                    className="h-9 text-xs font-sans"
                  >
                    <option value="minor">Minor</option>
                    <option value="moderate">Moderate</option>
                    <option value="major_critical">Critical (Immediate Alert)</option>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-zinc-700 dark:text-zinc-300">Assigned Labs *</label>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleTargetLab('all')}
                    className={
                      'px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ' +
                      (formTargetLabs.includes('all')
                        ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-950 dark:border-white'
                        : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800')
                    }
                  >
                    All Labs
                  </button>
                  {labs.map((l) => {
                    const selected = !formTargetLabs.includes('all') && formTargetLabs.includes(l.id)
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => toggleTargetLab(l.id)}
                        className={
                          'px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ' +
                          (selected
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800')
                        }
                      >
                        {l.name}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-indigo-500" />
                  <span>1-Tap Affected Item Chips (comma-separated)</span>
                </label>
                <Input
                  placeholder="e.g. Workstation PC, Monitor, UPS / Power, Smart Panel"
                  value={formQuickItemsText}
                  onChange={(e) => setFormQuickItemsText(e.target.value)}
                  className="h-9 text-xs font-sans"
                />
                {previewChips.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {previewChips.map((chip) => (
                      <span
                        key={chip}
                        className="px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[10.5px] font-medium"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="font-bold text-zinc-700 dark:text-zinc-300">
                  Short Description / Protocol (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="When teachers should pick this category..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-2.5 text-xs font-sans focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setIsModalOpen(false)
                    setEditingRow(null)
                  }}
                  className="text-xs cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmitting}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs cursor-pointer"
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-1.5">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Saving...</span>
                    </span>
                  ) : (
                    <span>{editingRow ? 'Save Changes' : 'Create Category'}</span>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- CONFIRMATION & REFERENTIAL INTEGRITY MODAL --- */}
      {confirmDialog.isOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150 select-none font-sans">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div
                className={
                  'p-2.5 rounded-xl ' +
                  (confirmDialog.isReferenced
                    ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                    : 'bg-rose-500/10 text-rose-600 dark:text-rose-400')
                }
              >
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div className="space-y-1 flex-1">
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">{confirmDialog.title}</h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {confirmDialog.description}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
                className="text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isConfirming}
                onClick={handleConfirmAction}
                className={
                  'font-bold text-xs cursor-pointer ' +
                  (confirmDialog.isReferenced
                    ? 'bg-amber-600 hover:bg-amber-700 text-white'
                    : 'bg-rose-600 hover:bg-rose-700 text-white')
                }
              >
                {isConfirming ? (
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Processing...</span>
                  </span>
                ) : (
                  <span>{confirmDialog.isReferenced ? 'Archive Category' : 'Confirm Remove'}</span>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Card>
  )
}
