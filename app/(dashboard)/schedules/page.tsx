import SchedulesClient from './schedules-client'
import { getCurrentUserProfile } from '@/app/actions/auth'

export const dynamic = 'force-dynamic'

export default async function SchedulesPage() {
  const initialUser = await getCurrentUserProfile()
  return <SchedulesClient initialUser={initialUser} />
}