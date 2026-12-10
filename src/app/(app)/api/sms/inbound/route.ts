import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { resolveProfile } from '@/lib/profile'
import { verifyMessenteSignature, type MessenteInboundMessage } from '@/lib/messente'
import {
  parseReply,
  applyPatientReply,
  findBookingByInboundSender,
} from '@/lib/patientBookingReply'

export const dynamic = 'force-dynamic'

/**
 * Messente inbound-SMS (MO) webhook — a patient replies TAIP/NE to the reminder.
 * Vilnius-only: on Šiauliai (`profile.sms` false) this returns 404 and imports no
 * Messente send module (only the pure HMAC verifier, which uses `crypto`), so
 * the clinic carries no SMS dependency.
 *
 * Verifies the `X-Messente-Signature` HMAC over the RAW body with the inbound
 * number's Shared Secret, parses taip/ne strictly, matches the sender's phone to
 * an upcoming confirmed booking, and confirms/cancels it. Returns 200 for every
 * processed/ignored/not-found case (so Messente does not retry); 401 only on a
 * bad signature.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const profile = resolveProfile()
  if (!profile.sms) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  // Read the RAW body for HMAC verification — never a re-serialized JSON.
  const raw = await request.text()
  const signature = request.headers.get('x-messente-signature')
  const secret = process.env.MESSENTE_INBOUND_SECRET
  if (!verifyMessenteSignature(raw, signature, secret)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  let body: MessenteInboundMessage
  try {
    body = JSON.parse(raw)
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 })
  }

  const action = parseReply(body.text)
  // Non-match (anything other than exact taip/ne) → ignore, no-op, no reply.
  if (action) {
    const payload = await getPayload({ config: configPromise })
    const booking = await findBookingByInboundSender(payload, body.sender)
    if (booking) {
      await applyPatientReply(payload, booking.id as number, action, 'sms')
    }
  }

  return NextResponse.json({ ok: true })
}
