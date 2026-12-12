import { getPgPool } from '@/lib/db'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'

export interface PushNotificationPayload {
  title: string
  body: string
  url?: string
  tag?: string
  category?: string
  requiresAck?: boolean
  notificationId?: string | null
}

async function getWebPushClient() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim()
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim()
  const subject = process.env.VAPID_SUBJECT?.trim() || 'mailto:computerlab.rrlss@gmail.com'
  if (!publicKey || !privateKey) return null

  try {
    const mod = await import('web-push')
    const webpush = (mod as any).default || mod
    webpush.setVapidDetails(subject, publicKey, privateKey)
    return webpush
  } catch {
    return null
  }
}

export async function sendWebPushToAllDevices(payload: PushNotificationPayload) {
  const webpush = await getWebPushClient()
  if (!webpush) return

  let subs: Array<{ endpoint: string; p256dh: string; auth: string }> = []

  try {
    const pool = getPgPool()
    const res = await pool.query(
      'SELECT DISTINCT ON (endpoint) endpoint, p256dh, auth FROM public.push_subscriptions ORDER BY endpoint, updated_at DESC;'
    )
    subs = res.rows || []
  } catch (e) {
    console.warn('[WebPush] PG device lookup failed, trying Supabase:', e)
    if (isSupabaseConfigured()) {
      try {
        const supabase = await createClient()
        const { data } = await (supabase as any)
          .from('push_subscriptions')
          .select('endpoint, p256dh, auth')
        const seen = new Set<string>()
        for (const row of data || []) {
          if (row?.endpoint && !seen.has(row.endpoint)) {
            seen.add(row.endpoint)
            subs.push(row)
          }
        }
      } catch {}
    }
  }

  if (subs.length === 0) return

  const serialized = JSON.stringify(payload)
  await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          serialized,
          { TTL: 3600, urgency: 'high' }
        )
      } catch (err: any) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          try {
            const pool = getPgPool()
            await pool.query('DELETE FROM public.push_subscriptions WHERE endpoint = $1;', [sub.endpoint])
          } catch {}
        } else {
          console.warn('[WebPush] sendNotification failed:', err?.statusCode || err?.message)
        }
      }
    })
  )
}

export async function sendWebPushToUsers(
  _userIds: string[],
  payload: PushNotificationPayload
) {
  await sendWebPushToAllDevices(payload)
}

export async function sendWebPushToRoles(
  _roles: string[],
  payload: PushNotificationPayload
) {
  await sendWebPushToAllDevices(payload)
}
