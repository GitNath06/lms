'use client'

import { subscribeToSync } from '@/lib/sync-bus'

import { useState, useEffect, useCallback, useRef } from 'react'
import {
  reportIncident,
  updateIncidentStatus,
  escalateIncidentToHOD,
  getIncidents,
  getNotifications,
  markNotificationRead as markNotifReadAction,
  acknowledgeNotification as acknowledgeNotifAction,
  markAllNotificationsRead as markAllNotifsReadAction,
  clearReadNotifications as clearReadNotifsAction,
  deleteNotification as deleteNotificationAction,
  type LabIncidentRecord,
  type LabNotificationRecord,
} from '@/app/actions/incidents'

export type { LabIncidentRecord, LabNotificationRecord }
import { createClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { fetchWithClientCache, invalidateCacheByPrefix, getCachedData } from '@/lib/cache/client-query-cache'
import { getProjectScopedStorageKey } from '@/lib/project-storage'

const INCIDENTS_KEY = getProjectScopedStorageKey('lab_incidents_v1')
const NOTIFS_KEY = getProjectScopedStorageKey('lab_notifications_v1')
const OUTBOX_KEY = getProjectScopedStorageKey('lab_pending_incidents_outbox_v1')

function getPendingOutbox(): LabIncidentRecord[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(OUTBOX_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    }
  } catch {}
  return []
}

function savePendingOutbox(queue: LabIncidentRecord[]) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(queue))
    queueMicrotask(() => {
      window.dispatchEvent(
        new CustomEvent('sync-status-changed', {
          detail: { pendingIncidentsCount: queue.length },
        })
      )
    })
  } catch {}
}

function addToOutbox(record: LabIncidentRecord) {
  const current = getPendingOutbox()
  const filtered = current.filter((item) => item.id !== record.id)
  savePendingOutbox([...filtered, record])
}

function removeFromOutbox(id: string) {
  const current = getPendingOutbox()
  savePendingOutbox(current.filter((item) => item.id !== id))
}

export function useIncidentState() {
  const [incidents, setIncidents] = useState<LabIncidentRecord[]>(() => {
    const cached = getCachedData<LabIncidentRecord[]>('incidents:list')
    if (Array.isArray(cached) && cached.length > 0) return cached
    return []
  })
  const [notifications, setNotifications] = useState<LabNotificationRecord[]>(() => {
    const cached = getCachedData<LabNotificationRecord[]>('notifications:list')
    if (Array.isArray(cached) && cached.length > 0) return cached
    return []
  })
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    const cached = getCachedData<LabIncidentRecord[]>('incidents:list')
    return !cached || cached.length === 0
  })
  const [hasFetchedOnce, setHasFetchedOnce] = useState<boolean>(() => {
    const cached = getCachedData<LabIncidentRecord[]>('incidents:list')
    return Boolean(cached && cached.length > 0)
  })
  const isFlushingRef = useRef(false)

  // Load from localStorage on mount (prevents SSR hydration mismatch)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(INCIDENTS_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) setIncidents(parsed)
      }
      const savedNotifs = localStorage.getItem(NOTIFS_KEY)
      if (savedNotifs) {
        const parsed = JSON.parse(savedNotifs)
        if (Array.isArray(parsed) && parsed.length > 0) setNotifications(parsed)
      }
    } catch (e) {}
  }, [])

  // Flush Outbox Queue to Supabase
  const flushOutbox = useCallback(async () => {
    if (typeof window === 'undefined' || !navigator.onLine) return
    if (!isSupabaseConfigured()) return
    if (isFlushingRef.current) return

    const pending = getPendingOutbox()
    if (pending.length === 0) return

    isFlushingRef.current = true
    try {
      for (const item of pending) {
        const res = await reportIncident({
          id: item.id,
          lab_id: item.lab_id,
          schedule_id: item.schedule_id,
          date: item.date,
          session_label: item.session_label,
          subject_name: item.subject_name,
          subject_teacher_name: item.subject_teacher_name,
          batch_name: item.batch_name,
          title: item.title,
          circumstances: item.circumstances,
          photo_url: item.photo_url,
          incident_type: item.incident_type,
          severity: item.severity,
          equipment_name: item.equipment_name,
          quantity: item.quantity,
          student_rolls: item.student_rolls,
          is_fined: item.is_fined,
          fine_amount: item.fine_amount,
          resolution_notes: item.resolution_notes || undefined,
          reported_by: item.reported_by,
        })

        if (res && res.success) {
          removeFromOutbox(item.id)
        }
      }
    } catch (err) {
      console.warn('Error flushing incidents outbox:', err)
    } finally {
      isFlushingRef.current = false
    }
  }, [])

  const persistIncidents = useCallback(
    (updater: LabIncidentRecord[] | ((prev: LabIncidentRecord[]) => LabIncidentRecord[]), meta?: { action?: string; incidentId?: string; incident?: LabIncidentRecord; updates?: any }) => {
      setIncidents((prev) => {
        const rawUpdated = typeof updater === 'function' ? updater(prev) : updater
        // Guarantee deduplication by ID
        const seen = new Set<string>()
        const updated: LabIncidentRecord[] = []
        for (const item of rawUpdated) {
          if (item && item.id && !seen.has(item.id)) {
            seen.add(item.id)
            updated.push(item)
          }
        }
        try {
          invalidateCacheByPrefix('incidents')
          if (typeof window !== 'undefined') {
            localStorage.setItem(INCIDENTS_KEY, JSON.stringify(updated))
            queueMicrotask(() => {
              window.dispatchEvent(new CustomEvent('incidents-updated', {
                detail: meta || { action: 'refresh' },
              }))
            })
          }
        } catch (e) {}
        return updated
      })
    },
    []
  )

  const persistNotifs = useCallback(
    (updater: LabNotificationRecord[] | ((prev: LabNotificationRecord[]) => LabNotificationRecord[])) => {
      setNotifications((prev) => {
        const rawUpdated = typeof updater === 'function' ? updater(prev) : updater
        // Guarantee deduplication by ID
        const seen = new Set<string>()
        const updated: LabNotificationRecord[] = []
        for (const item of rawUpdated) {
          if (item && item.id && !seen.has(item.id)) {
            seen.add(item.id)
            updated.push(item)
          }
        }
        try {
          invalidateCacheByPrefix('notifications')
          if (typeof window !== 'undefined') {
            localStorage.setItem(NOTIFS_KEY, JSON.stringify(updated))
            queueMicrotask(() => {
              window.dispatchEvent(new Event('notifications-updated'))
            })
          }
        } catch (e) {}
        return updated
      })
    },
    []
  )

  const loadRemoteData = useCallback(async () => {
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/login')) {
      return
    }

    try {
      await flushOutbox()
      const [remoteInc, remoteNotifs] = await Promise.all([
        fetchWithClientCache('incidents:list', () => getIncidents(), { staleTimeMs: 30_000 }),
        fetchWithClientCache('notifications:list', () => getNotifications(), { staleTimeMs: 20_000 }),
      ])

      if (Array.isArray(remoteInc)) {
        const pending = getPendingOutbox()
        const pendingIds = new Set(pending.map((p) => p.id))
        const filteredRemote = remoteInc.filter((r) => !pendingIds.has(r.id))
        
        // Guarantee strict uniqueness of merged incidents
        const seen = new Set<string>()
        const merged: LabIncidentRecord[] = []
        for (const item of [...pending, ...filteredRemote]) {
          if (item && item.id && !seen.has(item.id)) {
            seen.add(item.id)
            merged.push(item)
          }
        }
        try {
          localStorage.setItem(INCIDENTS_KEY, JSON.stringify(merged))
        } catch {}
        setIncidents(merged)
      }

      if (Array.isArray(remoteNotifs)) {
        // Guarantee strict uniqueness of notifications
        const seen = new Set<string>()
        const dedupedNotifs: LabNotificationRecord[] = []
        for (const notif of remoteNotifs) {
          if (notif && notif.id && !seen.has(notif.id)) {
            seen.add(notif.id)
            dedupedNotifs.push(notif)
          }
        }
        try {
          localStorage.setItem(NOTIFS_KEY, JSON.stringify(dedupedNotifs))
        } catch {}
        setNotifications(dedupedNotifs)
      }
    } catch (e: any) {
      if (e?.name !== 'AbortError' && !e?.message?.includes('Failed to fetch')) {
        console.warn('Using local incidents cache:', e)
      }
    } finally {
      setIsLoading(false)
      setHasFetchedOnce(true)
    }
  }, [flushOutbox])

  useEffect(() => {
    loadRemoteData()

    const refreshNotificationsNow = () => {
      invalidateCacheByPrefix('notifications')
      loadRemoteData()
    }

    const handleOnline = () => {
      flushOutbox()
      refreshNotificationsNow()
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshNotificationsNow()
      }
    }
    window.addEventListener('online', handleOnline)
    window.addEventListener('focus', refreshNotificationsNow)
    document.addEventListener('visibilitychange', handleVisibility)

    const unsubSchedulesSync = subscribeToSync('schedules', () => {
      refreshNotificationsNow()
    })
    const unsubNotifsSync = subscribeToSync('incidents', () => {
      refreshNotificationsNow()
    })

    // High-reliability background sync heartbeat (every 12 seconds)
    const syncInterval = setInterval(() => {
      if (typeof window !== 'undefined' && navigator.onLine) {
        loadRemoteData()
      }
    }, 5000)

    if (isSupabaseConfigured()) {
      try {
        const supabase = createClient()
        const channelName = `incidents-feed-${Math.random().toString(36).substring(2, 8)}`
        const channel = supabase
          .channel(channelName)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'schedules' }, () => {
            invalidateCacheByPrefix('notifications')
            loadRemoteData()
          })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'lab_incidents' }, () => {
            invalidateCacheByPrefix('incidents')
            loadRemoteData()
          })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'lab_notifications' }, (payload: any) => {
            invalidateCacheByPrefix('notifications')
            if (payload?.eventType === 'INSERT' && payload?.new?.id) {
              setNotifications((prev) =>
                prev.some((n) => n.id === payload.new.id) ? prev : [payload.new, ...prev]
              )
            } else if (payload?.eventType === 'UPDATE' && payload?.new?.id) {
              setNotifications((prev) =>
                prev.map((n) => (n.id === payload.new.id ? { ...n, ...payload.new } : n))
              )
            }
            loadRemoteData()
          })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'workstation_issues' }, () => {
            loadRemoteData()
          })
          .subscribe()

        return () => {
          clearInterval(syncInterval)
          window.removeEventListener('online', handleOnline)
          window.removeEventListener('focus', refreshNotificationsNow)
          document.removeEventListener('visibilitychange', handleVisibility)
          unsubSchedulesSync()
          unsubNotifsSync()
          supabase.removeChannel(channel)
        }
      } catch {}
    }

    return () => {
      clearInterval(syncInterval)
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('focus', refreshNotificationsNow)
      document.removeEventListener('visibilitychange', handleVisibility)
      unsubSchedulesSync()
      unsubNotifsSync()
    }
  }, [flushOutbox, loadRemoteData])

  // Cross-tab sync
  useEffect(() => {
    const handleUpdate = () => {
      try {
        const savedInc = localStorage.getItem(INCIDENTS_KEY)
        if (savedInc) {
          const parsed = JSON.parse(savedInc)
          if (Array.isArray(parsed)) {
            const seen = new Set<string>()
            const deduped: LabIncidentRecord[] = []
            for (const item of parsed) {
              if (item && item.id && !seen.has(item.id)) {
                seen.add(item.id)
                deduped.push(item)
              }
            }
            setIncidents(deduped)
          }
        }
        const savedNotifs = localStorage.getItem(NOTIFS_KEY)
        if (savedNotifs) {
          const parsed = JSON.parse(savedNotifs)
          if (Array.isArray(parsed)) {
            const seen = new Set<string>()
            const deduped: LabNotificationRecord[] = []
            for (const notif of parsed) {
              if (notif && notif.id && !seen.has(notif.id)) {
                seen.add(notif.id)
                deduped.push(notif)
              }
            }
            setNotifications(deduped)
          }
        }
      } catch (e) {}
    }

    window.addEventListener('incidents-updated', handleUpdate)
    window.addEventListener('notifications-updated', handleUpdate)
    window.addEventListener('storage', (e) => {
      if (e.key === INCIDENTS_KEY || e.key === NOTIFS_KEY) handleUpdate()
    })
    return () => {
      window.removeEventListener('incidents-updated', handleUpdate)
      window.removeEventListener('notifications-updated', handleUpdate)
      window.removeEventListener('storage', handleUpdate as any)
    }
  }, [])

  // Action: File new incident
  const logIncident = async (data: Omit<LabIncidentRecord, 'id' | 'created_at' | 'status' | 'escalated_to_hod' | 'fine_paid'> & { id?: string }) => {
    const recordId = data.id || `inc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    const isCritical = data.severity === 'major_critical'

    const newRecord: LabIncidentRecord = {
      ...data,
      id: recordId,
      status: isCritical ? 'escalated_to_hod' : 'reported',
      escalated_to_hod: isCritical,
      fine_paid: false,
      created_at: new Date().toISOString(),
    }

    // 1. Optimistic save with targeted meta (filter pre-existing by id to avoid duplicates)
    persistIncidents((prev) => [newRecord, ...prev.filter((i) => i.id !== recordId)], {
      action: 'created',
      incidentId: recordId,
      incident: newRecord,
    })

    const labName =
      data.lab_id === 'chem'
        ? 'Chemistry Lab'
        : data.lab_id === 'phys'
        ? 'Physics Lab'
        : data.lab_id === 'comp'
        ? 'Computer Lab'
        : `${data.lab_id.toUpperCase()} Lab`

    // Generate local notifications optimistically for Admin, Lab In-Charge, and HOD
    const localNotifs: LabNotificationRecord[] = [
      {
        id: `notif-${recordId}-admin`,
        incident_id: recordId,
        target_role: 'super_admin',
        target_lab_id: data.lab_id,
        title: `${isCritical ? '🚨 CRITICAL: ' : ''}${data.title}`,
        message: `${labName}: Reported by ${data.reported_by} during ${data.session_label} (${data.batch_name}).`,
        severity: isCritical ? 'critical' : data.severity === 'moderate' ? 'warning' : 'info',
        is_read: false,
        created_at: new Date().toISOString(),
      },
      {
        id: `notif-${recordId}-incharge`,
        incident_id: recordId,
        target_role: 'lab_incharge',
        target_lab_id: data.lab_id,
        title: `Damage Reported in ${labName}`,
        message: `${data.title} (${data.batch_name}). Assigned to Lab In-Charge for repair or replacement triage.`,
        severity: isCritical ? 'critical' : data.severity === 'moderate' ? 'warning' : 'info',
        is_read: false,
        created_at: new Date().toISOString(),
      },
      {
        id: `notif-${recordId}-teacher`,
        incident_id: recordId,
        target_role: 'teacher',
        target_user_id: (data as any).reported_by_id || null,
        target_lab_id: data.lab_id,
        title: `Incident Report Submitted: ${data.title}`,
        message: `Your report for ${data.equipment_name || data.title} has been logged in ${labName} and queued for Lab In-Charge triage.`,
        severity: 'info',
        is_read: false,
        created_at: new Date().toISOString(),
      },
    ]

    if (isCritical || data.severity === 'moderate') {
      localNotifs.push({
        id: `notif-${recordId}-hod`,
        incident_id: recordId,
        target_role: 'hod',
        target_lab_id: data.lab_id,
        title: `${isCritical ? '🚨 HOD Escalation: ' : 'HOD Notice: '}${data.title}`,
        message: `${labName}: Practical session damage reported for ${data.batch_name}. ${isCritical ? 'Immediate Head directive required.' : 'Logged in institutional register.'}`,
        severity: isCritical ? 'critical' : 'warning',
        is_read: false,
        created_at: new Date().toISOString(),
      })
    }

    // Filter out any notification with same incident_id to avoid double notifications
    persistNotifs((prev) => [...localNotifs, ...prev.filter((n) => n.incident_id !== recordId)])

    // Broadcast instant incident event across components and tabs
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('new-incident-broadcast', {
          detail: { incident: newRecord, notifs: localNotifs },
        })
      )
    }

    // 2. Queue in outbox
    addToOutbox(newRecord)

    // 3. Attempt server action if online (pass the EXACT recordId to prevent double record creation!)
    if (navigator.onLine) {
      try {
        const res = await reportIncident({
          ...data,
          id: recordId,
        })
        if (res && res.success) {
          removeFromOutbox(recordId)
          if (res.incident) {
            persistIncidents((prev) =>
              prev.map((i) => (i.id === recordId ? res.incident! : i))
            )
          }
        }
      } catch (e) {
        console.warn('Network offline, incident queued in outbox:', e)
      }
    }

    return newRecord
  }

  // Action: Escalate to HOD
  const escalateToHOD = async (id: string, reason: string) => {
    const escNow = new Date().toISOString()
    persistIncidents(
      (prev) =>
        prev.map((i) =>
          i.id === id
            ? {
                ...i,
                status: 'escalated_to_hod',
                escalated_to_hod: true,
                escalation_reason: reason,
                escalated_at: escNow,
              }
            : i
        ),
      {
        action: 'escalated',
        incidentId: id,
        updates: {
          status: 'escalated_to_hod',
          escalated_to_hod: true,
          escalation_reason: reason,
          escalated_at: escNow,
        },
      }
    )

    const targetItem = incidents.find((i) => i.id === id)
    if (targetItem) {
      const hodNotif: LabNotificationRecord = {
        id: `notif-${Date.now()}-hod-esc`,
        incident_id: id,
        target_role: 'hod',
        target_lab_id: targetItem.lab_id,
        title: `⚡ HOD Escalation: ${targetItem.equipment_name}`,
        message: `Escalated for HOD Intervention: "${reason}". Session: ${targetItem.session_label}.`,
        severity: 'critical',
        is_read: false,
        created_at: new Date().toISOString(),
      }
      persistNotifs((prev) => [hodNotif, ...prev])
    }

    if (navigator.onLine) {
      await escalateIncidentToHOD(id, reason)
    }
  }

  // Action: Resolve or change status (Under Repair, Replaced, Resolved)
  const resolveIncident = async (
    id: string,
    data: {
      status: 'under_repair' | 'replaced' | 'resolved'
      resolution_notes?: string
      resolved_by: string
      fine_paid?: boolean
      fine_receipt_no?: string
    }
  ) => {
    const updateNow = new Date().toISOString()
    persistIncidents(
      (prev) =>
        prev.map((i) =>
          i.id === id
            ? {
                ...i,
                status: data.status,
                resolution_notes: data.resolution_notes || i.resolution_notes,
                resolved_by: data.resolved_by,
                resolved_at: updateNow,
                fine_paid: typeof data.fine_paid === 'boolean' ? data.fine_paid : i.fine_paid,
                fine_receipt_no: data.fine_receipt_no || i.fine_receipt_no,
              }
            : i
        ),
      {
        action: 'status_updated',
        incidentId: id,
        updates: {
          status: data.status,
          resolution_notes: data.resolution_notes,
          resolved_by: data.resolved_by,
          resolved_at: updateNow,
        },
      }
    )

    if (navigator.onLine) {
      await updateIncidentStatus(id, data)
    }
  }

  // Action: Mark notification read
  const markAsRead = async (id: string) => {
    persistNotifs((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
    if (navigator.onLine) {
      await markNotifReadAction(id)
    }
  }

  const acknowledgeNotif = async (id: string) => {
    const nowIso = new Date().toISOString()
    persistNotifs((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, is_read: true, acknowledged_at: nowIso } : n
      )
    )
    if (navigator.onLine) {
      await acknowledgeNotifAction(id)
    }
  }

  const markAllAsRead = async (role?: string) => {
    persistNotifs((prev) =>
      prev.map((n) =>
        !n.requires_ack && (!role || n.target_role === role || n.target_role === 'all')
          ? { ...n, is_read: true }
          : n
      )
    )
    if (navigator.onLine) {
      await markAllNotifsReadAction(role)
    }
  }

  const clearReadNotifications = async (role?: string) => {
    persistNotifs((prev) => prev.filter((n) => !n.is_read))
    if (navigator.onLine) {
      await clearReadNotifsAction(role)
    }
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length

  const deleteNotification = async (id: string) => {

    persistNotifs((prev) => prev.filter((n) => n.id !== id))

    await deleteNotificationAction(id)

  }


  return {
    incidents,
    notifications,
    unreadCount,
    isLoading,
    hasFetchedOnce,
    refreshIncidents: loadRemoteData,
    logIncident,
    escalateToHOD,
    resolveIncident,
    markAsRead,
    acknowledgeNotif,
    markAllAsRead,
    clearReadNotifications,

    deleteNotification,
    flushOutbox,
  }
}
