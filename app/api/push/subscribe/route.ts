import { NextResponse } from 'next/server'
import { getServerUserScope } from '@/lib/context/server-user-scope'
import { getPgPool } from '@/lib/db'

export async function POST(req: Request) {
  const scope = await getServerUserScope()
  const userId = (scope as any).userId || (scope as any).id
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json()
  const sub = body?.subscription
  if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
    return NextResponse.json({ error: 'Invalid push subscription' }, { status: 400 })
  }

  const pool = getPgPool()
  await pool.query(
    `INSERT INTO public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW())
     ON CONFLICT (endpoint) DO UPDATE
       SET user_id = EXCLUDED.user_id,
           p256dh = EXCLUDED.p256dh,
           auth = EXCLUDED.auth,
           user_agent = EXCLUDED.user_agent,
           updated_at = NOW();`,
    [userId, sub.endpoint, sub.keys.p256dh, sub.keys.auth, req.headers.get('user-agent') || null]
  )

  return NextResponse.json({ success: true })
}
