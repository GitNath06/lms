'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'

type PresenceListener = (ids: Set<string>) => void

let currentOnlineIds = new Set<string>()
const listeners = new Set<PresenceListener>()

function notifyListeners(nextIds: Set<string>) {
  currentOnlineIds = nextIds
  listeners.forEach((listener) => listener(nextIds))
}

function extractOnlineUserIds(state: Record<string, Array<Record<string, unknown>>>): Set<string> {
  const ids = new Set<string>()
  for (const [presenceKey, entries] of Object.entries(state)) {
    if (presenceKey && !presenceKey.startsWith('observer-')) {
      ids.add(presenceKey)
    }
    if (Array.isArray(entries)) {
      for (const entry of entries) {
        if (typeof entry?.user_id === 'string' && entry.user_id) {
          ids.add(entry.user_id)
        }
      }
    }
  }
  return ids
}

/**
 * Mounted once in DashboardLayout to broadcast the active staff member's presence
 * and maintain the shared live online-staff set.
 */
export function StaffPresenceTracker({ userId }: { userId?: string | null }) {
  useEffect(() => {
    if (!userId || !isSupabaseConfigured()) return

    const supabase = createClient()
    const channel = supabase.channel('online-staff', {
      config: {
        presence: { key: userId },
      },
    })

    const syncState = () => {
      const state = channel.presenceState() as Record<string, Array<Record<string, unknown>>>
      notifyListeners(extractOnlineUserIds(state))
    }

    channel
      .on('presence', { event: 'sync' }, syncState)
      .on('presence', { event: 'join' }, syncState)
      .on('presence', { event: 'leave' }, syncState)
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            user_id: userId,
            online_at: new Date().toISOString(),
          })
        }
      })

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        channel.track({
          user_id: userId,
          online_at: new Date().toISOString(),
        }).catch(() => {})
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      channel.untrack().catch(() => {})
      supabase.removeChannel(channel).catch(() => {})
    }
  }, [userId])

  return null
}

/**
 * Hook returning a live Set of currently online staff user IDs.
 */
export function useOnlineStaffIds(): Set<string> {
  const [onlineIds, setOnlineIds] = useState<Set<string>>(() => new Set(currentOnlineIds))

  useEffect(() => {
    const handleUpdate = (ids: Set<string>) => {
      setOnlineIds(new Set(ids))
    }
    listeners.add(handleUpdate)
    setOnlineIds(new Set(currentOnlineIds))

    return () => {
      listeners.delete(handleUpdate)
    }
  }, [])

  return onlineIds
}