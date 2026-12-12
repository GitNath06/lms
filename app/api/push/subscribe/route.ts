import { NextResponse } from 'next/server'
import { getServerUserScope } from '@/lib/context/server-user-scope'
import { getPgPool } from '@/lib/db'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'

export async function POST(req: Request) {
  let userId: string | null = null
  try {
    const scope = await getServerUserScope()
    userId = (scope as any)?.userId || (scope as any)?.id || null
  } catch {}

  const body = await req.json()
  const sub = body?.subscription
  if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
    return NextResponse.json({ error: 'Invalid push subscription' }, { status: 400 })
  }

  const userAgent = req.headers.get('user-agent') || null
  let saved = false

  try {
    const pool = getPgPool()
    await pool.query([
      'CREATE TABLE IF NOT EXISTS public.push_subscriptions (',
      '  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),',
      '  user_id UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,',
      '  endpoint TEXT NOT NULL UNIQUE,',
      '  p256dh TEXT NOT NULL,',
      '  auth TEXT NOT NULL,',
      '  user_agent TEXT NULL,',
      '  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),',
      '  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()',
      ');',
      'ALTER TABLE public.push_subscriptions ALTER COLUMN user_id DROP NOT NULL;'
    ].join('\n'))
    await pool.query([
      'INSERT INTO public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent, updated_at)',
      'VALUES ($1, $2, $3, $4, $5, NOW())',
      'ON CONFLICT (endpoint) DO UPDATE',
      '  SET user_id = COALESCE(EXCLUDED.user_id, public.push_subscriptions.user_id),',
      '      p256dh = EXCLUDED.p256dh,',
      '      auth = EXCLUDED.auth,',
      '      user_agent = EXCLUDED.user_agent,',
      '      updated_at = NOW();'
    ].join('\n'), [userId, sub.endpoint, sub.keys.p256dh, sub.keys.auth, userAgent])
    saved = true
  } catch (pgErr) {
    console.warn('[PushSubscribe] PG pool write failed, trying Supabase fallback:', pgErr)
  }

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient()
      const { error } = await (supabase as any).from('push_subscriptions').upsert(
        {
          user_id: userId,
          endpoint: sub.endpoint,
          p256dh: sub.keys.p256dh,
          auth: sub.keys.auth,
          user_agent: userAgent,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'endpoint' }
      )
      if (!error) saved = true
    } catch (sbErr) {
      console.warn('[PushSubscribe] Supabase upsert fallback failed:', sbErr)
    }
  }

  if (!saved) {
    return NextResponse.json({ error: 'Failed to persist device push subscription' }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
