'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { broadcastSync, subscribeToSync } from '@/lib/sync-bus'
import {
  getCalendarSettingsAction,
  updateInstitutionSetting,
} from '@/app/actions/settings'
import {
  getCachedData,
  setCachedData,
} from '@/lib/cache/client-query-cache'
import { getProjectScopedStorageKey } from '@/lib/project-storage'
import {
  DEFAULT_CALENDAR_SETTINGS,
  normalizeCalendarSettings,
  type CalendarSettings,
} from '@/lib/calendar-settings'
export type { CalendarSettings } from '@/lib/calendar-settings'

const STORAGE_KEY = getProjectScopedStorageKey('lmr_calendar_settings')

// Statutory baseline in Nepal: Saturday is statutory weekly off, Sunday is open
function getInitialCalendarSettings(initialSettings?: CalendarSettings | null): CalendarSettings {
  if (initialSettings) {
    return normalizeCalendarSettings(initialSettings)
  }
  return DEFAULT_CALENDAR_SETTINGS
}

export function useCalendarSettings(initialSettings?: CalendarSettings | null) {
  const [settings, setSettings] = useState<CalendarSettings>(() =>
    getInitialCalendarSettings(initialSettings)
  )
  const [mounted, setMounted] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const pendingUpdate = useRef(false)

  // Reconcile if server-passed initialSettings changes
  useEffect(() => {
    if (initialSettings && typeof initialSettings === 'object') {
      setSettings((prev) => {
        if (
          prev.startDay !== initialSettings.startDay ||
          prev.sundayWeekend !== initialSettings.sundayWeekend ||
          prev.saturdayWeekend !== initialSettings.saturdayWeekend
        ) {
          const normalized = normalizeCalendarSettings(initialSettings)
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized))
            setCachedData('settings:calendar', normalized)
          } catch (error) {
            console.warn('[LMR] Failed to cache initial calendar settings:', error)
          }
          return normalized
        }
        return prev
      })
    }
  }, [initialSettings])

  // 1. Initial hydration + Authoritative DB Reconcile + Supabase Realtime Subscription
  useEffect(() => {
    let isMounted = true
    setMounted(true)
    
    if (!initialSettings) {
      const cached = getCachedData<CalendarSettings>('settings:calendar')
      if (cached) {
        try {
          setSettings(normalizeCalendarSettings(cached))
        } catch (error) {
          console.warn('[LMR] Ignoring invalid in-memory calendar settings:', error)
        }
      } else {
        try {
          const stored = localStorage.getItem(STORAGE_KEY)
          if (stored) {
            setSettings(normalizeCalendarSettings(JSON.parse(stored)))
          }
        } catch (error) {
          console.warn('[LMR] Ignoring invalid cached calendar settings:', error)
        }
      }
    }
    // A. Reconcile directly with PostgreSQL, bypassing process and client caches.
    getCalendarSettingsAction().then((result) => {
      if (!isMounted) return
      if (!result.success) {
        setLoadError(result.error)
        console.error('[LMR] Could not load authoritative calendar settings:', result.error)
        return
      }

      setLoadError(null)
      const dbSettings = result.data
      if (dbSettings) {
        setSettings((prev) => {
          if (JSON.stringify(prev) !== JSON.stringify(dbSettings)) {
            try {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(dbSettings))
              setCachedData('settings:calendar', dbSettings)
            } catch (error) {
              console.warn('[LMR] Failed to cache authoritative calendar settings:', error)
            }
            return dbSettings
          }
          return prev
        })
      }
    }).catch((error) => {
      setLoadError('Institutional calendar settings could not be verified.')
      console.error('[LMR] Could not load authoritative calendar settings:', error)
    })

    // B. Supabase Realtime Subscription (Instant Multi-Device Sync)
    let channel: any = null
    if (isSupabaseConfigured()) {
      const supabase = createClient()
      try {
        const existing = supabase.getChannels().find((c: any) => c.topic === 'realtime:realtime-calendar-settings')
        if (existing) {
          supabase.removeChannel(existing)
        }
      } catch (e) {}
      channel = supabase
        .channel('realtime-calendar-settings')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'institution_settings',
            filter: 'key=eq.calendar_settings',
          },
          (payload: any) => {
            if (payload.new && payload.new.value && isMounted) {
              let remote: CalendarSettings
              try {
                remote = normalizeCalendarSettings(payload.new.value)
              } catch (error) {
                console.error('[LMR] Ignoring invalid realtime calendar settings:', error)
                return
              }

              setSettings(remote)
              setLoadError(null)
              try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(remote))
                setCachedData('settings:calendar', remote)
              } catch (error) {
                console.warn('[LMR] Failed to cache realtime calendar settings:', error)
              }
            }
          }
        )
        .subscribe()
    }

    // C. Cross-tab sync listeners
    const handleSync = () => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY)
        if (stored && isMounted) {
          setSettings(normalizeCalendarSettings(JSON.parse(stored)))
        }
      } catch (error) {
        console.warn('[LMR] Ignoring invalid cross-tab calendar settings:', error)
      }
    }

    window.addEventListener('storage', handleSync)
    window.addEventListener('lmr_settings_updated', handleSync)
    const unsubBus = subscribeToSync('settings', (msg) => {
      if (msg && msg.payload && isMounted) {
        try {
          setSettings(normalizeCalendarSettings(msg.payload))
        } catch (error) {
          console.error('[LMR] Ignoring invalid synchronized calendar settings:', error)
        }
      }
    })

    return () => {
      isMounted = false
      window.removeEventListener('storage', handleSync)
      window.removeEventListener('lmr_settings_updated', handleSync)
      unsubBus()
      if (channel && isSupabaseConfigured()) {
        const supabase = createClient()
        supabase.removeChannel(channel)
      }
    }
  }, [])

  // 2. Authoritative Settings Mutation
  const updateSettings = useCallback(
    async (newSettings: Partial<CalendarSettings>) => {
      if (pendingUpdate.current) {
        return { success: false, error: 'A calendar policy update is already in progress.' }
      }

      pendingUpdate.current = true
      setIsSaving(true)
      const previous = settings

      // Auto-align startDay with sundayWeekend
      let computedStartDay = newSettings.startDay || settings.startDay
      if (newSettings.sundayWeekend !== undefined && newSettings.startDay === undefined) {
        computedStartDay = newSettings.sundayWeekend ? 'mon' : 'sun'
      }

      const updated: CalendarSettings = {
        ...settings,
        ...newSettings,
        startDay: computedStartDay,
      }

      const publishLocalSettings = (next: CalendarSettings) => {
        setSettings(next)
        try {
          setCachedData('settings:calendar', next)
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
        } catch (error) {
          console.warn('[LMR] Failed to synchronize calendar settings locally:', error)
        }
        window.dispatchEvent(new Event('lmr_settings_updated'))
        broadcastSync('settings', next)
      }

      try {
        // Optimistically update, but roll back every local cache if PostgreSQL rejects the write.
        publishLocalSettings(updated)
        const res = await updateInstitutionSetting('calendar_settings', updated)
        if (!res.success) {
          publishLocalSettings(previous)
          setLoadError(res.error || 'Calendar policy could not be saved.')
          return {
            success: false,
            error: res.error || 'Calendar policy could not be saved.',
          }
        }

        setLoadError(null)
        return { success: true }
      } catch (error) {
        publishLocalSettings(previous)
        const message = error instanceof Error ? error.message : 'Calendar policy could not be saved.'
        setLoadError(message)
        return {
          success: false,
          error: message,
        }
      } finally {
        pendingUpdate.current = false
        setIsSaving(false)
      }
    },
    [settings]
  )

  return {
    settings,
    mounted,
    isSaving,
    loadError,
    updateSettings,
    startDay: settings.startDay,
    sundayWeekend: settings.sundayWeekend,
    saturdayWeekend: settings.saturdayWeekend,
  }
}
