'use client'

import React, { useState, useRef, useEffect, useMemo } from 'react'
import Link from 'next/link'
import {
  Bell,
  AlertTriangle,
  AlertOctagon,
  Info,
  Check,
  CheckCheck,
  ChevronRight,
  ExternalLink,
  X,
  Wrench,
  Radio,
  Calendar,
  User,
  Trash2,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import { useIncidentState, LabIncidentRecord, LabNotificationRecord } from '@/hooks/use-incident-state'
import { deleteNotification as deleteNotificationServer } from '@/app/actions/incidents'
import IncidentDrawer from '@/components/dashboard/incident-drawer'
import { Button } from '@/components/ui/button'

function playNotificationChime() {
  if (typeof window === 'undefined') return
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext
    if (!AudioContextClass) return
    const ctx = new AudioContextClass()
    const now = ctx.currentTime

    const osc1 = ctx.createOscillator()
    const gain1 = ctx.createGain()
    osc1.type = 'sine'
    osc1.frequency.setValueAtTime(523.25, now)
    gain1.gain.setValueAtTime(0.1, now)
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.25)
    osc1.connect(gain1)
    gain1.connect(ctx.destination)
    osc1.start(now)
    osc1.stop(now + 0.25)

    const osc2 = ctx.createOscillator()
    const gain2 = ctx.createGain()
    osc2.type = 'sine'
    osc2.frequency.setValueAtTime(659.25, now + 0.11)
    gain2.gain.setValueAtTime(0.12, now + 0.11)
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.38)
    osc2.connect(gain2)
    gain2.connect(ctx.destination)
    osc2.start(now + 0.11)
    osc2.stop(now + 0.38)
  } catch {
    // Audio blocked prior to user interaction
  }
}

function formatTimeAgo(isoStr: string): string {
  try {
    const date = new Date(isoStr)
    const now = new Date()
    const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000)

    if (diffSec < 45) return 'Now'
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  } catch {
    return ''
  }
}

interface FormattedNotifMeta {
  kind: 'critical' | 'incident' | 'approved' | 'declined' | 'request' | 'registration' | 'terminal' | 'general'
  isCriticalSection: boolean
  badge: string
  shortTitle: string
  shortSummary: string
  actionLabel: string
  accentBar: string
  badgeStyle: string
  iconBoxStyle: string
}

function formatNotificationCard(n: LabNotificationRecord): FormattedNotifMeta {
  const cat = n.category || n.metadata?.category || ''
  const rawTitle = (n.title || '')
    .replace(/^[\u{1F6A8}\u26A0\uFE0F\u26A1\u2139\uFE0F\s]+/u, '')
    .trim()
  const rawMsg = (n.message || '')
    .replace(/,?\s*Department:\s*[^)]+/i, '')
    .trim()

    const isSchedDeleted = cat === 'schedule_deleted' || /session deleted/i.test(rawTitle)
  const isSchedRescheduled = cat === 'schedule_rescheduled' || /session rescheduled|session reassigned/i.test(rawTitle)
  if (isSchedDeleted || isSchedRescheduled) {
    const ackSuffix = n.acknowledged_at
      ? ' • Acknowledged'
      : n.requires_ack
      ? ' • Ack Required'
      : ''
    return {
      kind: isSchedDeleted ? 'critical' : 'request',
      isCriticalSection: isSchedDeleted || Boolean(n.requires_ack && !n.acknowledged_at),
      badge: (isSchedDeleted ? 'DELETED' : 'RESCHEDULED') + ackSuffix,
      shortTitle: rawTitle,
      shortSummary: rawMsg,
      actionLabel: 'View Routine',
      accentBar: isSchedDeleted ? 'bg-rose-500' : 'bg-amber-500',
      badgeStyle: isSchedDeleted
        ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
        : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
      iconBoxStyle: isSchedDeleted
        ? 'bg-rose-100 text-rose-600 dark:bg-rose-950/70 dark:text-rose-400'
        : 'bg-amber-100 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400',
    }
  }
  const isSlot =
    cat === 'booking_request' ||
    cat === 'booking_approved' ||
    cat === 'booking_denied' ||
    rawTitle.includes('Slot') ||
    rawTitle.includes('Booking') ||
    Boolean(n.metadata?.schedule_id)

  const isIncident = !isSlot && (cat === 'incident' || Boolean(n.incident_id))
  const isCritical = n.severity === 'critical' || isIncident
  const isApproved = cat === 'booking_approved' || /approved/i.test(rawTitle)
  const isDeclined = cat === 'booking_denied' || /declined|rejected/i.test(rawTitle)
  const isRequest = cat === 'booking_request' || /booking request/i.test(rawTitle)
  const isReg = /registration/i.test(rawTitle) || /approval|registered/i.test(rawMsg)
  const isTerminal = /assistance|workstation/i.test(rawTitle) || /terminal|station/i.test(rawMsg)

  if (isApproved) {
    const shortTitle = rawTitle.replace(/^Slot Request Approved:\s*/i, '').replace(/\s+-\s+/, ' \u2022 ')
    const slotMatch = rawMsg.match(/\(([^)]+)\)/)
    const shortSummary = slotMatch ? `${slotMatch[1]} \u2022 Confirmed` : rawMsg.replace(/^Your booking request for\s+/i, '')
    return {
      kind: 'approved',
      isCriticalSection: false,
      badge: 'Approved',
      shortTitle,
      shortSummary,
      actionLabel: 'View',
      accentBar: 'bg-emerald-500',
      badgeStyle: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
      iconBoxStyle: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    }
  }

  if (isDeclined) {
    const shortTitle = rawTitle.replace(/^Slot Request Declined:\s*/i, '').replace(/\s+-\s+/, ' \u2022 ')
    const slotMatch = rawMsg.match(/\(([^)]+)\)/)
    const reasonMatch = rawMsg.match(/Reason:\s*"?([^".]+)"?/i)
    const parts = [slotMatch?.[1], reasonMatch?.[1]].filter(Boolean)
    const shortSummary = parts.length > 0 ? parts.join(' \u2014 ') : rawMsg.replace(/^Your booking request for\s+/i, '').replace(/\s*You can submit a new request.*$/i, '')
    return {
      kind: 'declined',
      isCriticalSection: false,
      badge: 'Declined',
      shortTitle,
      shortSummary,
      actionLabel: 'Rebook',
      accentBar: 'bg-rose-500',
      badgeStyle: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
      iconBoxStyle: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
    }
  }

  if (isRequest) {
    const requester = rawTitle.replace(/^Slot Booking Request:\s*/i, '').trim()
    const subMatch = rawMsg.match(/"([^"]+)"/)
    const classMatch = rawMsg.match(/\(([^)]+)\)/)
    const periodMatch = rawMsg.match(/on\s+([A-Z]{3}\s+Period\s+[^.]+)/i)
    const shortTitle = subMatch
      ? `${subMatch[1].split(' - ')[0]} \u2022 ${classMatch?.[1] || requester}`
      : rawTitle
    const shortSummary = [requester, periodMatch?.[1]].filter(Boolean).join(' \u2022 ') || rawMsg
    return {
      kind: 'request',
      isCriticalSection: false,
      badge: 'Request',
      shortTitle,
      shortSummary,
      actionLabel: 'Review',
      accentBar: 'bg-amber-500',
      badgeStyle: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
      iconBoxStyle: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    }
  }

  if (isCritical || isIncident) {
    const shortTitle = rawTitle.replace(/^(?:CRITICAL|HOD ESCALATION|Incident Report Submitted):\s*/i, '')
    const shortSummary = rawMsg
      .replace(/\s*has been logged and queued for Lab In-Charge triage\.?/i, '')
      .replace(/^Your report for\s+/i, '')
    return {
      kind: n.severity === 'critical' ? 'critical' : 'incident',
      isCriticalSection: true,
      badge: n.severity === 'critical' ? 'Critical' : 'Incident',
      shortTitle,
      shortSummary,
      actionLabel: 'Inspect',
      accentBar: 'bg-rose-500',
      badgeStyle: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
      iconBoxStyle: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25',
    }
  }

  if (isReg) {
    return {
      kind: 'registration',
      isCriticalSection: false,
      badge: 'Account',
      shortTitle: rawTitle,
      shortSummary: rawMsg,
      actionLabel: 'Review',
      accentBar: 'bg-sky-500',
      badgeStyle: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20',
      iconBoxStyle: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20',
    }
  }

  if (isTerminal) {
    return {
      kind: 'terminal',
      isCriticalSection: false,
      badge: 'Terminal',
      shortTitle: rawTitle,
      shortSummary: rawMsg,
      actionLabel: 'Open',
      accentBar: 'bg-amber-500',
      badgeStyle: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
      iconBoxStyle: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    }
  }

  return {
    kind: 'general',
    isCriticalSection: false,
    badge: 'Notice',
    shortTitle: rawTitle,
    shortSummary: rawMsg,
    actionLabel: 'Open',
    accentBar: 'bg-indigo-500',
    badgeStyle: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
    iconBoxStyle: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
  }
}

interface NotificationBellProps {
  currentUserId?: string
  currentUserRole?: string
  currentUserName?: string
}

export default function NotificationBell({
  currentUserId,
  currentUserRole = 'teacher',
}: NotificationBellProps) {
  const { notifications, markAsRead, acknowledgeNotif, markAllAsRead, clearReadNotifications, deleteNotification, incidents } = useIncidentState()
  const [isOpen, setIsOpen] = useState<boolean>(false)
  const [mounted, setMounted] = useState<boolean>(false)
  const [activeTab, setActiveTab] = useState<'unread' | 'critical' | 'all'>('unread')
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set())
  const [pushSupported, setPushSupported] = useState<boolean>(false)
  const [pushSubscribed, setPushSubscribed] = useState<boolean>(false)
  const [showPushAutoPrompt, setShowPushAutoPrompt] = useState<boolean>(false)
  const [pushErrorHint, setPushErrorHint] = useState<string | null>(null)
  const autoPromptAttemptedRef = useRef<boolean>(false)

  const handleEnableMobilePush = async () => {
    try {
      setPushErrorHint(null)
      const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
      if (!vapidPublicKey) {
        setPushErrorHint('Missing NEXT_PUBLIC_VAPID_PUBLIC_KEY in .env.local (restart dev server).')
        return
      }
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') {
        if (perm === 'denied') {
          setPushErrorHint('Notifications are blocked in browser site settings.')
        }
        return
      }

      await navigator.serviceWorker.register('/sw.js', { scope: '/' })
      const reg = await navigator.serviceWorker.ready
      const padding = '='.repeat((4 - (vapidPublicKey.length % 4)) % 4)
      const base64 = (vapidPublicKey + padding).replace(/-/g, '+').replace(/_/g, '/')
      const rawData = window.atob(base64)
      const applicationServerKey = new Uint8Array(rawData.length)
      for (let i = 0; i < rawData.length; ++i) applicationServerKey[i] = rawData.charCodeAt(i)

      let subscription = await reg.pushManager.getSubscription()
      if (!subscription) {
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        })
      }

      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: subscription.toJSON ? subscription.toJSON() : subscription }),
      })
      if (res.ok) {
        setPushSubscribed(true)
        setShowPushAutoPrompt(false)
        setPushErrorHint(null)
      } else {
        setPushErrorHint('Could not save push subscription on server.')
      }
    } catch (e: any) {
      console.warn('Mobile push registration failed:', e)
      setPushErrorHint(
        e?.name === 'AbortError'
          ? 'Push service blocked (in Brave, enable "Use Google services for push messaging" in Privacy settings).'
          : e?.message || 'Push registration failed.'
      )
    }
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
    setPushSupported(supported)
    if (!supported) return

    if (Notification.permission === 'granted') {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .catch(() => null)
        .then(() => navigator.serviceWorker.ready)
        .then((reg) => reg.pushManager.getSubscription())
        .then(async (sub) => {
          if (!sub) {
            setShowPushAutoPrompt(true)
            await handleEnableMobilePush()
            return
          }
          setPushSubscribed(true)
          setShowPushAutoPrompt(false)
          await fetch('/api/push/subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ subscription: sub.toJSON ? sub.toJSON() : sub }),
          }).catch(() => {})
        })
        .catch(() => setShowPushAutoPrompt(true))
      return
    }

    if (Notification.permission === 'default') {
      const dismissed = sessionStorage.getItem('lmr_push_prompt_dismissed') === '1'
      if (!dismissed) {
        setShowPushAutoPrompt(true)
      }

      const triggerOnFirstClick = () => {
        if (autoPromptAttemptedRef.current) return
        if (Notification.permission !== 'default') return
        autoPromptAttemptedRef.current = true
        handleEnableMobilePush()
      }

      // Trigger native browser permission dialog on the user's very first click/tap
      window.addEventListener('click', triggerOnFirstClick, { capture: true })
      return () => {
        window.removeEventListener('click', triggerOnFirstClick, { capture: true })
      }
    }
  }, [])

  const [liveToast, setLiveToast] = useState<{
    incident: LabIncidentRecord
    notif: LabNotificationRecord
  } | null>(null)

  const [activeIncidentForReview, setActiveIncidentForReview] = useState<LabIncidentRecord | null>(null)
  const [isIncidentDrawerOpen, setIsIncidentDrawerOpen] = useState<boolean>(false)

  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMounted(true)

    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }

    const handleBroadcast = (e: Event) => {
      const customEvt = e as CustomEvent<{
        incident: LabIncidentRecord
        notifs: LabNotificationRecord[]
      }>
      if (customEvt.detail && customEvt.detail.incident) {
        playNotificationChime()
        setLiveToast({
          incident: customEvt.detail.incident,
          notif: customEvt.detail.notifs[0],
        })

        setTimeout(() => {
          setLiveToast(null)
        }, 8000)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('new-incident-broadcast', handleBroadcast)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('new-incident-broadcast', handleBroadcast)
    }
  }, [])

  const prevNotifIdsRef = useRef<Set<string> | null>(null)

  const userNotifications = useMemo(() => {
    const role = currentUserRole || 'teacher'
    const seen = new Set<string>()
    return notifications.filter((notif) => {
      if (!notif?.id || seen.has(notif.id) || dismissedIds.has(notif.id)) return false

      const recipientUserId = notif.target_user_id || notif.metadata?.target_user_id || null
      if (recipientUserId) {
        if (!currentUserId || recipientUserId !== currentUserId) return false
        seen.add(notif.id)
        return true
      }

      const dedupKey = notif.incident_id ? `${notif.incident_id}:${notif.target_role}` : notif.id
      if (seen.has(dedupKey)) return false
      seen.add(notif.id)
      seen.add(dedupKey)

      if (role === 'super_admin') return notif.target_role === 'super_admin' || notif.target_role === 'all'
      if (role === 'hod') return notif.target_role === 'hod' || notif.target_role === 'all'
      if (role === 'lab_incharge') return notif.target_role === 'lab_incharge' || notif.target_role === 'all'
      if (role === 'lab_assistant') return (notif.target_role as string) === 'lab_assistant' || notif.target_role === 'all'
      if (role === 'teacher') return notif.target_role === 'all'
      return false
    })
  }, [notifications, currentUserRole, currentUserId])

  useEffect(() => {
    if (!mounted) return
    const currentIds = new Set(userNotifications.map((n) => n.id))
    if (prevNotifIdsRef.current !== null) {
      const newItems = userNotifications.filter(
        (n) => !prevNotifIdsRef.current!.has(n.id) && !n.is_read
      )
      if (newItems.length > 0) {
        const latest = newItems[0]
        playNotificationChime()
        const matchingInc = incidents.find((i) => i.id === latest.incident_id)
        setLiveToast({
          incident: matchingInc as any,
          notif: latest,
        })
        if (!latest.requires_ack) {
          setTimeout(() => {
            setLiveToast((curr) => (curr?.notif.id === latest.id ? null : curr))
          }, 7000)
        }
      }
    }
    prevNotifIdsRef.current = currentIds
  }, [userNotifications, mounted, incidents])

  const enrichedNotifications = useMemo(() => {
    return userNotifications.map((n) => ({
      raw: n,
      meta: formatNotificationCard(n),
    }))
  }, [userNotifications])

  const userUnreadCount = useMemo(() => {
    return enrichedNotifications.filter((item) => !item.raw.is_read).length
  }, [enrichedNotifications])

  const criticalItems = useMemo(() => {
    return enrichedNotifications.filter((item) => item.meta.isCriticalSection)
  }, [enrichedNotifications])

  const unreadCriticalCount = useMemo(() => {
    return criticalItems.filter((item) => !item.raw.is_read).length
  }, [criticalItems])

  const filteredItems = useMemo(() => {
    if (activeTab === 'unread') {
      return enrichedNotifications.filter((item) => !item.raw.is_read)
    }
    if (activeTab === 'critical') {
      return criticalItems
    }
    return enrichedNotifications
  }, [enrichedNotifications, criticalItems, activeTab])

  const groupedSections = useMemo(() => {
    if (activeTab === 'critical') {
      return [{ id: 'critical-only', label: null, items: filteredItems }]
    }
    const criticalGroup = filteredItems.filter((i) => i.meta.isCriticalSection)
    const standardGroup = filteredItems.filter((i) => !i.meta.isCriticalSection)

    if (criticalGroup.length > 0 && standardGroup.length > 0) {
      return [
        { id: 'critical', label: `Critical & Incidents (${criticalGroup.length})`, items: criticalGroup },
        { id: 'updates', label: `Schedule & Activity (${standardGroup.length})`, items: standardGroup },
      ]
    }
    return [{ id: 'single', label: null, items: filteredItems }]
  }, [filteredItems, activeTab])

  const handleReviewAndManage = (notif: LabNotificationRecord) => {
    if (!notif.is_read) {
      markAsRead(notif.id)
    }
    setIsOpen(false)
    setLiveToast(null)

    if (notif.metadata?.action_url) {
      window.location.href = notif.metadata.action_url
      return
    }

    if (
      notif.title.includes('Slot') ||
      notif.title.includes('Booking') ||
      notif.title.includes('Routine') ||
      notif.metadata?.schedule_id
    ) {
      const schedId = notif.metadata?.schedule_id || notif.incident_id
      window.location.href = schedId ? `/schedules?focusSlotId=${schedId}` : '/schedules'
      return
    }

    if (
      notif.title.includes('Registration') ||
      notif.message.includes('approval') ||
      notif.message.includes('registered')
    ) {
      window.location.href = '/admin'
      return
    }

    if (
      notif.title.includes('Assistance') ||
      notif.title.includes('Workstation') ||
      notif.message.includes('Terminal') ||
      notif.message.includes('Station')
    ) {
      window.location.href = '/computer-lab'
      return
    }

    const foundInc = incidents.find((i) => i.id === notif.incident_id)
    if (foundInc) {
      setActiveIncidentForReview(foundInc)
      setIsIncidentDrawerOpen(true)
    } else {
      window.location.href = `/incidents?focusId=${notif.incident_id || ''}`
    }
  }

  const handleClearRead = async () => {
    if (clearReadNotifications) {
      await clearReadNotifications(currentUserRole)
    }
  }

  const handleDeleteNotification = async (id: string) => {
    setDismissedIds((prev) => {
      const next = new Set(prev)
      next.add(id)
      return next
    })
    if (liveToast?.notif.id === id) {
      setLiveToast(null)
    }
    if (deleteNotification) {
      await deleteNotification(id)
    } else {
      await deleteNotificationServer(id)
    }
  }

  const renderCardIcon = (kind: FormattedNotifMeta['kind']) => {
    switch (kind) {
      case 'approved':
        return <CheckCircle2 className="h-3.5 w-3.5" />
      case 'declined':
        return <XCircle className="h-3.5 w-3.5" />
      case 'request':
        return <Calendar className="h-3.5 w-3.5" />
      case 'critical':
      case 'incident':
        return <AlertOctagon className="h-3.5 w-3.5" />
      case 'registration':
        return <User className="h-3.5 w-3.5" />
      case 'terminal':
        return <Wrench className="h-3.5 w-3.5" />
      default:
        return <Info className="h-3.5 w-3.5" />
    }
  }

  const roleBadgeLabel = currentUserRole.replace(/_/g, ' ').toUpperCase()

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Header Bell Icon Button */}
      <button
        type="button"
        onClick={() => {
          const nextOpen = !isOpen
          setIsOpen(nextOpen)
          if (nextOpen) {
            setActiveTab('unread')
          }
        }}
        className="relative p-2.5 rounded-xl text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all border border-transparent hover:border-zinc-200 dark:hover:border-zinc-700 cursor-pointer shadow-2xs"
        title="Notifications"
      >
        <Bell className="h-4.5 w-4.5" />

        {mounted && userUnreadCount > 0 && (
          <span className={`absolute -top-0.5 -right-0.5 flex h-4.5 min-w-4.5 px-1 items-center justify-center rounded-full text-white font-mono text-[10px] font-bold shadow-md ${
            unreadCriticalCount > 0
              ? 'bg-rose-600 shadow-rose-600/30'
              : 'bg-indigo-600 shadow-indigo-600/30'
          }`}>
            {unreadCriticalCount > 0 && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
            )}
            <span className="relative z-10">{userUnreadCount > 99 ? '99+' : userUnreadCount}</span>
          </span>
        )}
      </button>

      {/* Automatic Push Notification Permission Prompt */}
      {mounted && pushSupported && !pushSubscribed && showPushAutoPrompt && (
        <div
          role="region"
          aria-label="Enable push notifications"
          className="fixed bottom-20 sm:bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-[95] sm:w-[370px] rounded-2xl bg-zinc-950/95 dark:bg-[#12141C]/95 backdrop-blur-md text-white p-3.5 border border-emerald-500/35 shadow-[0_14px_36px_-8px_rgba(0,0,0,0.7)] animate-in slide-in-from-bottom-3 fade-in duration-300 font-sans"
        >
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
              <Bell className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white tracking-tight">
                Enable Instant Push Alerts
              </p>
              <p className="text-[11px] text-zinc-400 leading-relaxed mt-0.5">
                Get real-time slot booking requests, approvals, and lab alerts even when the app is closed.
              </p>
              {pushErrorHint && (
                <p className="text-[10.5px] text-amber-400 leading-snug mt-1">
                  {pushErrorHint}
                </p>
              )}
              <div className="flex items-center gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={() => handleEnableMobilePush()}
                  className="h-7 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-[11px] font-bold transition-colors cursor-pointer"
                >
                  Allow Alerts
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPushAutoPrompt(false)
                    try {
                      sessionStorage.setItem('lmr_push_prompt_dismissed', '1')
                    } catch {}
                  }}
                  className="h-7 px-2.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 text-[11px] font-medium transition-colors cursor-pointer"
                >
                  Later
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowPushAutoPrompt(false)
                try {
                  sessionStorage.setItem('lmr_push_prompt_dismissed', '1')
                } catch {}
              }}
              className="p-1 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Close notification prompt"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Live Category-Aware Toast Pop-up */}
      {liveToast && (() => {
        const n = liveToast.notif
        const meta = formatNotificationCard(n)
        const needsAck = Boolean(n.requires_ack && !n.acknowledged_at)
        const isCriticalAlert = meta.kind === 'critical' || meta.kind === 'incident'

        const statusTextColor = isCriticalAlert || meta.kind === 'declined'
          ? 'text-rose-400'
          : meta.kind === 'approved'
          ? 'text-emerald-400'
          : 'text-amber-400'

        const borderGlow = isCriticalAlert
          ? 'border-rose-500/35 shadow-[0_12px_32px_-8px_rgba(244,63,94,0.28)]'
          : 'border-zinc-800/90 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.65)]'

        return (
          <div
            role="status"
            className={`fixed top-18 right-3 sm:right-5 left-3 sm:left-auto z-[100] w-auto sm:w-[360px] rounded-xl bg-[#121212]/95 backdrop-blur-md text-white px-3.5 py-2.5 border ${borderGlow} animate-in slide-in-from-top-2 fade-in duration-200 font-sans overflow-hidden`}
          >
            {/* Subtle Left Accent Bar */}
            <span className={`absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r-full ${meta.accentBar}`} />

            <div className="flex items-center justify-between gap-3 pl-1">
              {/* Left: Compact 2-line Header + Metadata */}
              <div
                onClick={async () => {
                  if (needsAck) await acknowledgeNotif(n.id)
                  handleReviewAndManage(n)
                }}
                className="min-w-0 flex-1 cursor-pointer group"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${meta.accentBar} ${isCriticalAlert ? 'animate-ping' : ''}`} />
                  <span className={`text-[10px] font-bold uppercase tracking-wider shrink-0 ${statusTextColor}`}>
                    {meta.badge}
                  </span>
                  <span className="text-zinc-600 text-[10px]">?</span>
                  <h4 className="text-xs font-semibold text-zinc-100 truncate group-hover:text-white">
                    {meta.shortTitle}
                  </h4>
                </div>

                <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                  {meta.shortSummary}
                </p>
              </div>

              {/* Right: Compact Action + Dismiss */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    if (needsAck) await acknowledgeNotif(n.id)
                    handleReviewAndManage(n)
                  }}
                  className="h-7 px-2.5 rounded-lg bg-white/10 hover:bg-white/16 text-zinc-100 hover:text-white text-[11px] font-medium flex items-center gap-0.5 transition-colors cursor-pointer"
                >
                  <span>{meta.actionLabel}</span>
                  <ChevronRight className="h-3 w-3 text-zinc-400" />
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    if (needsAck) await acknowledgeNotif(n.id)
                    setLiveToast(null)
                  }}
                  className="h-7 w-7 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-white/8 flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="Dismiss alert"
                  title="Dismiss"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-40 sm:hidden animate-in fade-in duration-200"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Clean High-Density Notification Center Drawer */}
      {isOpen && (
        <div className="fixed inset-x-2.5 top-[68px] z-50 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2.5 sm:w-[410px] w-auto max-w-[calc(100vw-1.25rem)] rounded-2xl bg-white dark:bg-[#12141C] shadow-2xl border border-zinc-200/90 dark:border-zinc-800/90 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200 font-sans">
          {/* Row 1: Clean Title + Role Pill + Compact Action Icons */}
          <div className="px-4 pt-3.5 pb-2.5 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-zinc-950/50">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white tracking-tight">
                  Notifications
                </h3>
                <span className="px-1.5 py-0.5 rounded-md bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-[9px] font-bold tracking-wider uppercase shrink-0">
                  {roleBadgeLabel}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {pushSupported && !pushSubscribed && (
                  <button
                    type="button"
                    onClick={handleEnableMobilePush}
                    className="flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 hover:bg-indigo-500/20 transition-colors cursor-pointer"
                    title="Enable browser push alerts"
                  >
                    <Radio className="h-3 w-3" />
                    <span>Push</span>
                  </button>
                )}

                {userUnreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllAsRead(currentUserRole)}
                    className="flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-lg text-zinc-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition-colors cursor-pointer"
                    title="Mark all as read"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>Read all</span>
                  </button>
                )}

                {enrichedNotifications.some((item) => item.raw.is_read) && (
                  <button
                    type="button"
                    onClick={handleClearRead}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition-colors cursor-pointer"
                    title="Clear read notifications"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="sm:hidden p-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer"
                  aria-label="Close notifications"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Row 2: 3-Tab Segmented Bar (New | Critical | All) */}
            <div className="mt-2.5 grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-200/60 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800/80">
              <button
                type="button"
                onClick={() => setActiveTab('unread')}
                className={`py-1 px-2 rounded-lg transition-all text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'unread'
                    ? 'bg-white text-zinc-950 dark:bg-zinc-800 dark:text-white shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                <span>New</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                  userUnreadCount > 0
                    ? 'bg-indigo-600 text-white'
                    : 'bg-zinc-300/60 dark:bg-zinc-800 text-zinc-500'
                }`}>
                  {userUnreadCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('critical')}
                className={`py-1 px-2 rounded-lg transition-all text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'critical'
                    ? 'bg-white text-zinc-950 dark:bg-zinc-800 dark:text-white shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                <span>Critical</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                  criticalItems.length > 0
                    ? unreadCriticalCount > 0
                      ? 'bg-rose-600 text-white'
                      : 'bg-rose-500/15 text-rose-500'
                    : 'bg-zinc-300/60 dark:bg-zinc-800 text-zinc-500'
                }`}>
                  {criticalItems.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`py-1 px-2 rounded-lg transition-all text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'all'
                    ? 'bg-white text-zinc-950 dark:bg-zinc-800 dark:text-white shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                <span>All</span>
                <span className="px-1.5 py-0.2 rounded-full bg-zinc-300/60 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 text-[10px] font-mono">
                  {enrichedNotifications.length}
                </span>
              </button>
            </div>
          </div>

          {/* Notifications List */}
          <div className="max-h-[calc(100dvh-230px)] sm:max-h-[370px] overflow-y-auto p-2 space-y-2">
            {filteredItems.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-1.5">
                <div className="h-9 w-9 rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 mx-auto flex items-center justify-center">
                  <Check className="h-4 w-4" />
                </div>
                <h4 className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                  {activeTab === 'unread'
                    ? 'All caught up'
                    : activeTab === 'critical'
                    ? 'No critical alerts'
                    : 'No notifications yet'}
                </h4>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 max-w-[240px] mx-auto">
                  {activeTab === 'unread'
                    ? 'No unread notices in your queue.'
                    : activeTab === 'critical'
                    ? 'Zero lab incidents or critical escalations.'
                    : 'Activity updates will appear here.'}
                </p>
                {activeTab === 'unread' && enrichedNotifications.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('all')}
                    className="text-[11px] font-semibold text-indigo-500 hover:underline pt-1 cursor-pointer"
                  >
                    View all ({enrichedNotifications.length})
                  </button>
                )}
              </div>
            ) : (
              groupedSections.map((section) => (
                <div key={section.id} className="space-y-1.5">
                  {section.label && (
                    <div className="px-2 pt-1 pb-0.5 flex items-center justify-between">
                      <span className={`text-[10px] font-bold uppercase tracking-wider ${
                        section.id === 'critical'
                          ? 'text-rose-500'
                          : 'text-zinc-400 dark:text-zinc-500'
                      }`}>
                        {section.label}
                      </span>
                    </div>
                  )}

                  {section.items.map(({ raw: n, meta }) => {
                    const needsAck = Boolean(n.requires_ack && !n.acknowledged_at)

                    return (
                      <div
                        key={n.id}
                        className={`group relative rounded-xl transition-all border px-3 py-2.5 flex items-center gap-2.5 overflow-hidden ${
                          !n.is_read
                            ? 'bg-zinc-50/90 dark:bg-zinc-900/90 border-zinc-200/90 dark:border-zinc-800 shadow-2xs'
                            : 'bg-white/60 dark:bg-zinc-950/40 border-zinc-100 dark:border-zinc-800/50 opacity-80 hover:opacity-100'
                        }`}
                      >
                        {/* Left Semantic Accent Strip */}
                        <span className={`absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full ${meta.accentBar}`} />

                        {/* Compact Category Icon */}
                        <div className={`h-7 w-7 rounded-lg border flex items-center justify-center shrink-0 ${meta.iconBoxStyle}`}>
                          {renderCardIcon(meta.kind)}
                        </div>

                        {/* Concise 2-Line Content */}
                        <div
                          onClick={() => handleReviewAndManage(n)}
                          className="flex-1 min-w-0 cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5">
                            <h4 className="text-xs font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                              {meta.shortTitle}
                            </h4>
                            <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wide border shrink-0 ${meta.badgeStyle}`}>
                              {meta.badge}
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                            {meta.shortSummary}
                          </p>
                        </div>

                        {/* Right: Timestamp + Delete + Compact Single-Click Action */}
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] text-zinc-400 font-mono">
                              {formatTimeAgo(n.created_at)}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDeleteNotification(n.id)
                              }}
                              className="p-0.5 rounded text-zinc-400/70 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              title="Delete notification"
                              aria-label="Delete notification"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            {needsAck ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  acknowledgeNotif(n.id)
                                }}
                                className="px-1.5 py-0.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-[10px] font-bold cursor-pointer transition-colors"
                                title="Acknowledge alert"
                              >
                                Ack
                              </button>
                            ) : !n.is_read ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  markAsRead(n.id)
                                }}
                                className="p-1 rounded-md text-zinc-400 hover:text-emerald-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                                title="Mark as read"
                              >
                                <Check className="h-3 w-3" />
                              </button>
                            ) : null}

                            <button
                              type="button"
                              onClick={() => handleReviewAndManage(n)}
                              className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 flex items-center gap-0.5 cursor-pointer transition-colors"
                            >
                              <span>{meta.actionLabel}</span>
                              <ChevronRight className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ))
            )}
          </div>

          {/* Minimal Status Footer */}
          <div className="px-4 py-2 border-t border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-zinc-950/60 flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Live Sync</span>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href="/incidents"
                onClick={() => setIsOpen(false)}
                className="text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium flex items-center gap-1"
              >
                <span>Incidents</span>
                <ExternalLink className="h-2.5 w-2.5" />
              </Link>
              {currentUserRole === 'super_admin' && (
                <Link
                  href="/admin"
                  onClick={() => setIsOpen(false)}
                  className="text-indigo-500 hover:text-indigo-400 font-semibold flex items-center gap-1"
                >
                  <span>Admin</span>
                  <ExternalLink className="h-2.5 w-2.5" />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Incident Drawer */}
      {activeIncidentForReview && (
        <IncidentDrawer
          incident={activeIncidentForReview}
          isOpen={isIncidentDrawerOpen}
          onClose={() => {
            setIsIncidentDrawerOpen(false)
            setActiveIncidentForReview(null)
          }}
          userRole={(currentUserRole as any) || 'teacher'}
        />
      )}
    </div>
  )
}
