'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getPgPool } from '@/lib/db'
import { invalidateUserProfileCache } from '@/app/actions/auth'
import { uploadProfilePhotoToStorage } from '@/lib/storage/supabase-storage'

export async function updateTeacherProfile(payload: {
  full_name: string
  phone?: string | null
  honorific?: string | null
  bio?: string | null
  teaching_preferences?: Record<string, any> | null
}): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { success: false, error: 'Unauthorized: Session not found.' }
    }

    const trimmedName = payload.full_name?.trim()
    if (!trimmedName || trimmedName.length < 2) {
      return { success: false, error: 'Full name must be at least 2 characters long.' }
    }

    const pool = getPgPool()
    await pool.query(
      `
      UPDATE public.profiles
      SET
        full_name = $1,
        phone = $2,
        honorific = $3,
        bio = $4,
        teaching_preferences = $5
      WHERE id = $6
    `,
      [
        trimmedName,
        payload.phone?.trim() || null,
        payload.honorific?.trim() || null,
        payload.bio?.trim() || null,
        JSON.stringify(payload.teaching_preferences || {}),
        user.id,
      ]
    )

    await invalidateUserProfileCache(user.id)
    revalidatePath('/profile')
    revalidatePath('/', 'layout')

    return { success: true }
  } catch (err: any) {
    console.error('Error updating profile:', err)
    return { success: false, error: err.message || 'Failed to update profile.' }
  }
}

export async function updateTeacherAvatar(
  base64OrBuffer: string
): Promise<{ success: boolean; photo_url?: string; error?: string }> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { success: false, error: 'Unauthorized: Session not found.' }
    }

    let publicUrl: string | null = null
    if (base64OrBuffer && base64OrBuffer.trim().length > 0) {
      publicUrl = await uploadProfilePhotoToStorage(user.id, base64OrBuffer)
    }

    if (publicUrl) {
      publicUrl = `${publicUrl.split('?')[0]}?v=${Date.now()}`
    }

    const pool = getPgPool()
    await pool.query(
      `
      UPDATE public.profiles
      SET photo_url = $1, avatar_url = $1
      WHERE id = $2
    `,
      [publicUrl, user.id]
    )

    await invalidateUserProfileCache(user.id)
    revalidatePath('/profile')
    revalidatePath('/', 'layout')

    return { success: true, photo_url: publicUrl || undefined }
  } catch (err: any) {
    console.error('Error updating avatar:', err)
    return { success: false, error: err.message || 'Failed to update photo.' }
  }
}

export interface AssignedClassSubject {
  id: string
  class_id: string
  class_name: string
  stream?: string | null
  subject_id: string
  subject_code: string
  subject_name: string
  default_lab_id: string
  lab_name: string
}

/**
 * Fetches the teacher's canonical assigned class_subjects
 * joined with class details, subject titles/codes, and lab names.
 */
export async function getTeacherAssignedClassSubjects(
  teacherId?: string
): Promise<AssignedClassSubject[]> {
  try {
    let targetId = teacherId
    if (!targetId) {
      const supabase = await createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return []
      targetId = user.id
    }

    const pool = getPgPool()
    const res = await pool.query(
      `
      SELECT 
        cs.id,
        cs.class_id,
        cs.subject_id,
        cs.default_lab_id,
        COALESCE(c.name, cs.class_id) AS class_name,
        c.stream_id AS stream,
        COALESCE(s.code, UPPER(cs.subject_id)) AS subject_code,
        COALESCE(s.name, cs.subject_id) AS subject_name,
        COALESCE(l.name, 'Unassigned Lab') AS lab_name
      FROM public.class_subjects cs
      LEFT JOIN public.classes c ON c.id = cs.class_id
      LEFT JOIN public.subjects s ON s.id = cs.subject_id
      LEFT JOIN public.labs l ON l.id = cs.default_lab_id
      WHERE cs.teacher_id::text = $1::text
      ORDER BY c.name ASC, s.name ASC;
      `,
      [targetId]
    )

    return (res.rows || []).map((r: any) => ({
      id: r.id,
      class_id: r.class_id,
      class_name: r.class_name || 'Class',
      stream: r.stream,
      subject_id: r.subject_id,
      subject_code: r.subject_code || 'SUBJ',
      subject_name: r.subject_name || 'Subject',
      default_lab_id: r.default_lab_id || '',
      lab_name: r.lab_name || 'Laboratory',
    }))
  } catch (err) {
    console.warn('Failed to get teacher assigned class subjects:', err)
    return []
  }
}
