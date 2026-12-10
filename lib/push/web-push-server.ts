import { getPgPool } from '@/lib/db'

export interface PushNotificationPayload {
  title: string
  body: string
  url?: string
  tag?: string
  category?: string
  requiresAck?: boolean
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

export async function sendWebPushToUsers(
  userIds: string[],
  payload: PushNotificationPayload
) {
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)))
  if (uniqueIds.length === 0) return

  const webpush = await getWebPushClient()
  if (!webpush) return

  try {
    const pool = getPgPool()
    const res = await pool.query(
      `SELECT id, endpoint, p256dh, auth
       FROM public.push_subscriptions
       WHERE user_id = ANY($1::uuid[]);`,
      [uniqueIds]
    )

    for (const sub of res.rows) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify(payload)
        )
      } catch (err: any) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          await pool.query(`DELETE FROM public.push_subscriptions WHERE id = $1;`, [sub.id])
        }
      }
    }
  } catch (e) {
    console.warn('[WebPush] Delivery skipped:', e)
  }
}

export async function sendWebPushToRoles(
  roles: string[],
  payload: PushNotificationPayload
) {
  if (roles.length === 0) return
  try {
    const pool = getPgPool()
    const res = await pool.query(
      `SELECT id FROM public.profiles
       WHERE role = ANY($1::text[])
         AND COALESCE(approval_status, 'approved') = 'approved';`,
      [roles]
    )
    const userIds = res.rows.map((r: any) => r.id)
    await sendWebPushToUsers(userIds, payload)
  } catch (e) {
    console.warn('[WebPush] Role lookup failed:', e)
  }
}
