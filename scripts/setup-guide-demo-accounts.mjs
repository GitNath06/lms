import './lib/require-dev-supabase-target.mjs'

import pg from 'pg'
import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'
import path from 'node:path'
import { DEFAULT_ROLE_PERMISSIONS } from '../lib/permissions.ts'

function loadEnv(file) {
  const envPath = path.resolve(process.cwd(), file)
  if (!fs.existsSync(envPath)) return
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    let val = trimmed.slice(eq + 1).trim()
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1)
    }
    if (!process.env[key]) process.env[key] = val
  }
}

loadEnv('.env.local')
loadEnv('.env')

const DEMO_USERS = [
  {
    email: 'teacher@rrl.edu.np',
    password: process.env.DEMO_TEACHER_PASSWORD || 'Teacher@12345',
    full_name: 'Prakash Adhikari',
    honorific: 'Mr.',
    bio: 'Computer Science Practical Instructor · Class 11 & 12 Labs',
    role: 'teacher',
    permissions: DEFAULT_ROLE_PERMISSIONS.teacher,
  },
  {
    email: 'incharge@rrl.edu.np',
    password: process.env.DEMO_INCHARGE_PASSWORD || 'Incharge@12345',
    full_name: 'Rajesh Sharma',
    honorific: 'Mr.',
    bio: 'Laboratory In-Charge · Infrastructure, Equipment & Workstation Care',
    role: 'lab_incharge',
    permissions: DEFAULT_ROLE_PERMISSIONS.lab_incharge,
  },
  {
    email: 'hod@rrl.edu.np',
    password: process.env.DEMO_HOD_PASSWORD || 'Hod@12345',
    full_name: 'Head of Department',
    honorific: 'Prof.',
    bio: 'Head of Department · Attendance Benchmarks, Breakages & Curricular Review',
    role: 'hod',
    permissions: DEFAULT_ROLE_PERMISSIONS.hod,
  },
]

async function main() {
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  })

  try {
    await pool.query('CREATE EXTENSION IF NOT EXISTS pgcrypto;')

    const idsByEmail = {}

    for (const acc of DEMO_USERS) {
      const existing = await pool.query('SELECT id FROM auth.users WHERE email = $1', [acc.email])
      let userId

      if (existing.rows.length > 0) {
        userId = existing.rows[0].id
        await pool.query(
          `
          UPDATE auth.users
          SET
            encrypted_password = crypt($1, gen_salt('bf', 10)),
            email_confirmed_at = COALESCE(email_confirmed_at, now()),
            raw_app_meta_data = '{"provider":"email","providers":["email"]}'::jsonb,
            raw_user_meta_data = jsonb_build_object('full_name', $2::text, 'role', $3::text, 'email_verified', true),
            updated_at = now()
          WHERE id = $4
          `,
          [acc.password, acc.full_name, acc.role, userId]
        )
      } else {
        const res = await pool.query(
          `
          INSERT INTO auth.users (
            instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
            raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token,
            email_change_token_new, email_change, is_sso_user, is_anonymous, created_at, updated_at
          ) VALUES (
            '00000000-0000-0000-0000-000000000000'::uuid,
            gen_random_uuid(),
            'authenticated',
            'authenticated',
            $1,
            crypt($2, gen_salt('bf', 10)),
            now(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            jsonb_build_object('full_name', $3::text, 'role', $4::text, 'email_verified', true),
            '', '', '', '', false, false, now(), now()
          ) RETURNING id;
          `,
          [acc.email, acc.password, acc.full_name, acc.role]
        )
        userId = res.rows[0].id
      }

      const ident = await pool.query(
        `SELECT id FROM auth.identities WHERE user_id = $1::uuid AND provider = 'email'`,
        [userId]
      )
      if (ident.rows.length === 0) {
        await pool.query(
          `
          INSERT INTO auth.identities (
            id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
          ) VALUES (
            gen_random_uuid(),
            $1::uuid,
            jsonb_build_object('sub', $1::text, 'email', $2::text, 'email_verified', true, 'phone_verified', false),
            'email',
            $1::text,
            now(),
            now(),
            now()
          );
          `,
          [userId, acc.email]
        )
      }

      await pool.query(
        `
        INSERT INTO public.profiles (
          id, email, full_name, honorific, bio, role, department, is_active, approval_status, permissions, created_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, NULL, true, 'approved', $7::jsonb, now()
        )
        ON CONFLICT (id) DO UPDATE SET
          email = EXCLUDED.email,
          full_name = EXCLUDED.full_name,
          honorific = EXCLUDED.honorific,
          bio = EXCLUDED.bio,
          role = EXCLUDED.role,
          department = NULL,
          is_active = true,
          approval_status = 'approved',
          permissions = EXCLUDED.permissions;
        `,
        [
          userId,
          acc.email,
          acc.full_name,
          acc.honorific,
          acc.bio,
          acc.role,
          JSON.stringify(acc.permissions),
        ]
      )

      idsByEmail[acc.email] = userId
      console.log(`Synced demo account: ${acc.email} (${acc.role}) -> ${userId}`)
    }

    // Add clean dedicated demo class_subjects for teacher@rrl.edu.np using unused 'elec-12' & 'ict-8' subjects
    // so existing faculty records remain completely untouched.
    const teacherId = idsByEmail['teacher@rrl.edu.np']
    const mappingSeeds = [
      { class_id: '11eng', subject_id: 'elec-12', default_lab_id: 'comp' },
      { class_id: '12eng', subject_id: 'elec-12', default_lab_id: 'comp' },
    ]

    const assignedCsIds = []
    for (const item of mappingSeeds) {
      const found = await pool.query(
        `SELECT id, teacher_id FROM public.class_subjects WHERE class_id = $1 AND subject_id = $2 LIMIT 1`,
        [item.class_id, item.subject_id]
      )
      if (found.rows.length > 0) {
        assignedCsIds.push(found.rows[0].id)
      } else {
        const ins = await pool.query(
          `
          INSERT INTO public.class_subjects (class_id, subject_id, teacher_id, default_lab_id, academic_year_id)
          VALUES ($1, $2, $3, $4, '2083')
          RETURNING id;
          `,
          [item.class_id, item.subject_id, teacherId, item.default_lab_id]
        )
        assignedCsIds.push(ins.rows[0].id)
      }
    }
    const primaryCsId = assignedCsIds[0]
    const secondaryCsId = assignedCsIds[1] || assignedCsIds[0]
    console.log('Demo teacher class_subjects ready:', assignedCsIds)

    // Non-colliding weekly timetable slots for teacher@rrl.edu.np
    const demoSlots = [
      {
        id: 'demo-teacher-sun-t2',
        day_key: 'sun',
        slot_id: 't2',
        start_time: '10:55',
        end_time: '11:40',
        subject_name: 'ELEC-12 - Digital Electronics & Logic Lab',
        batch_name: '11 C',
        cs_id: primaryCsId,
      },
      {
        id: 'demo-teacher-mon-t3',
        day_key: 'mon',
        slot_id: 't3',
        start_time: '11:45',
        end_time: '12:30',
        subject_name: 'ELEC-12 - Digital Electronics & Logic Lab',
        batch_name: '12 C',
        cs_id: secondaryCsId,
      },
      {
        id: 'demo-teacher-wed-t6',
        day_key: 'wed',
        slot_id: 't6',
        start_time: '14:25',
        end_time: '15:10',
        subject_name: 'ELEC-12 - Digital Electronics & Logic Lab',
        batch_name: '11 C',
        cs_id: primaryCsId,
      },
      {
        id: 'demo-teacher-fri-t2',
        day_key: 'fri',
        slot_id: 't2',
        start_time: '10:55',
        end_time: '11:40',
        subject_name: 'ELEC-12 - Digital Electronics & Logic Lab',
        batch_name: '12 C',
        cs_id: secondaryCsId,
      },
    ]

    for (const sl of demoSlots) {
      await pool.query(
        `
        INSERT INTO public.schedules (
          id, lab_id, teacher_id, subject_name, batch_name, start_time, end_time,
          slot_id, day_key, span, is_merged, status, metadata, academic_year_id, class_subject_id
        ) VALUES (
          $1, 'comp', $2, $3, $4, $5, $6, $7, $8, 1, false, 'scheduled',
          jsonb_build_object('labName', 'Computer Lab', 'teacher', 'Prakash Adhikari', 'status', 'scheduled', 'studentsCount', 34),
          '2083', $9
        )
        ON CONFLICT (id) DO UPDATE SET
          teacher_id = EXCLUDED.teacher_id,
          subject_name = EXCLUDED.subject_name,
          batch_name = EXCLUDED.batch_name,
          class_subject_id = EXCLUDED.class_subject_id;
        `,
        [sl.id, teacherId, sl.subject_name, sl.batch_name, sl.start_time, sl.end_time, sl.slot_id, sl.day_key, sl.cs_id]
      )
    }
    console.log('Demo teacher weekly practical slots ensured.')

    // Verify Supabase Auth signInWithPassword works cleanly for both demo accounts
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    if (url && key) {
      const supabase = createClient(url, key)
      for (const acc of DEMO_USERS) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: acc.email,
          password: acc.password,
        })
        if (error) {
          throw new Error(`Sign-in verification failed for ${acc.email}: ${error.message}`)
        }
        console.log(`Verified login OK -> ${acc.email} (${data.user?.id})`)
        await supabase.auth.signOut()
      }
    }
  } finally {
    await pool.end()
  }
}

main().catch((err) => {
  console.error('Demo account setup failed:', err)
  process.exit(1)
})
