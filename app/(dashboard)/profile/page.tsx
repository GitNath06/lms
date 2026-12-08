import React from 'react'
import { ProfileClientView } from '@/components/profile/profile-client-view'
import { getCurrentUserProfile } from '@/app/actions/auth'
import { getTeacherAssignedClassSubjects } from '@/app/actions/profile'

export const metadata = {
  title: 'Faculty Profile & Preferences | LabSync LIMS',
  description: 'Manage academic identity, honorifics, and teaching preferences.',
}

export default async function ProfilePage() {
  const profile = await getCurrentUserProfile()
  const assignedClassSubjects = profile?.id
    ? await getTeacherAssignedClassSubjects(profile.id)
    : []

  return (
    <ProfileClientView
      initialProfile={profile}
      assignedClassSubjects={assignedClassSubjects}
    />
  )
}
