import { NextResponse } from 'next/server'
import { acknowledgeNotification } from '@/app/actions/incidents'

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))
    const id = typeof body?.id === 'string' ? body.id.trim() : ''
    if (!id) {
      return NextResponse.json({ success: false, error: 'Missing notification id' }, { status: 400 })
    }
    const res = await acknowledgeNotification(id)
    if (!res.success) {
      return NextResponse.json(res, { status: 400 })
    }
    return NextResponse.json({ success: true, id })
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to acknowledge notification' },
      { status: 500 }
    )
  }
}