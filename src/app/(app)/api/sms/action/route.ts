import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { resolveProfile } from '@/lib/profile'
import {
  applyPatientReply,
  findBookingByToken,
  type PatientReplyAction,
} from '@/lib/patientBookingReply'

export const dynamic = 'force-dynamic'

/**
 * Confirm/cancel link action — the Patvirtinti / Atšaukti buttons on the
 * tokenised page POST here. Same effect as the TAIP/NE SMS reply (shared
 * `applyPatientReply`). Vilnius-only (404 on Šiauliai). The unguessable token
 * authorises the action in place of a login.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const profile = resolveProfile()
  if (!profile.sms) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  let body: { token?: string; action?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 })
  }

  const token = (body.token ?? '').trim()
  const action = body.action
  if (!token || (action !== 'confirm' && action !== 'cancel')) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  const payload = await getPayload({ config: configPromise })
  const booking = await findBookingByToken(payload, token)
  if (!booking) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const result = await applyPatientReply(
    payload,
    booking.id as number,
    action as PatientReplyAction,
    'link',
  )
  return NextResponse.json({ outcome: result.outcome, status: result.status })
}
