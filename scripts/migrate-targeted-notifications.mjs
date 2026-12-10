import './lib/require-dev-supabase-target.mjs'

import pg from 'pg'
import fs from 'fs'
import path from 'path'

function loadEnv() {
  for (const file of ['.env.local', '.env']) {
    const fullPath = path.resolve(process.cwd(), file)
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath, 'utf8')
      for (const line of content.split('\n')) {
        const trimmed = line.trim()
        if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
          const idx = trimmed.indexOf('=')
          const key = trimmed.substring(0, idx).trim()
          const val = trimmed.substring(idx + 1).trim().replace(/^['"]|['"]$/g, '')
          if (!process.env[key]) {
            process.env[key] = val
          }
        }
      }
    }
  }
}

loadEnv()

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
})

async function run() {
  await client.connect()
  console.log('--- APPLYING TARGETED NOTIFICATIONS & WEB PUSH MIGRATION ---')

  await client.query(`
    -- 1. Add user-targeting, category, and acknowledgment columns to lab_notifications
    ALTER TABLE public.lab_notifications
      ADD COLUMN IF NOT EXISTS target_user_id UUID NULL,
      ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'general',
      ADD COLUMN IF NOT EXISTS requires_ack BOOLEAN NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS acknowledged_at TIMESTAMPTZ NULL,
      ADD COLUMN IF NOT EXISTS acknowledged_by UUID NULL;

    CREATE INDEX IF NOT EXISTS idx_lab_notifications_target_user
      ON public.lab_notifications (target_user_id, created_at DESC);

    -- 2. Scope SELECT RLS so user-targeted rows only reach that exact user
    DROP POLICY IF EXISTS "read lab notifications" ON public.lab_notifications;
    CREATE POLICY "read lab notifications" ON public.lab_notifications
    FOR SELECT TO public
    USING (
      (target_user_id IS NOT NULL AND target_user_id = auth.uid())
      OR (
        target_user_id IS NULL AND (
          public.is_privileged()
          OR target_role = public.current_role()
          OR target_role = 'all'
        )
      )
    );

    -- 3. Scope UPDATE RLS so users can only mark/acknowledge their own alerts
    DROP POLICY IF EXISTS "update lab notifications" ON public.lab_notifications;
    CREATE POLICY "update lab notifications" ON public.lab_notifications
    FOR UPDATE TO public
    USING (
      (target_user_id IS NOT NULL AND target_user_id = auth.uid())
      OR (
        target_user_id IS NULL AND (
          public.is_privileged()
          OR target_role = public.current_role()
          OR target_role = 'all'
        )
      )
    )
    WITH CHECK (
      (target_user_id IS NOT NULL AND target_user_id = auth.uid())
      OR (
        target_user_id IS NULL AND (
          public.is_privileged()
          OR target_role = public.current_role()
          OR target_role = 'all'
        )
      )
    );

    -- 4. Create Web Push subscription store per user
    CREATE TABLE IF NOT EXISTS public.push_subscriptions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
      endpoint TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      user_agent TEXT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user
      ON public.push_subscriptions (user_id);

    ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "manage own push subscriptions" ON public.push_subscriptions;
    CREATE POLICY "manage own push subscriptions" ON public.push_subscriptions
    FOR ALL TO public
    USING (user_id = auth.uid() OR public.is_privileged())
    WITH CHECK (user_id = auth.uid() OR public.is_privileged());

    -- 5. Ensure tables are registered in supabase_realtime
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND tablename = 'lab_notifications'
      ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.lab_notifications;
      END IF;
    END $$;

    -- 6. Reload PostgREST schema cache
    NOTIFY pgrst, 'reload schema';
  `)

  console.log('Migration complete: lab_notifications columns, RLS policies, and push_subscriptions table applied.')
  await client.end()
}

run().catch((err) => {
  console.error('Migration failed:', err)
  process.exit(1)
})