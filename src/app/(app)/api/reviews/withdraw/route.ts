import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { WITHDRAWAL_NOT_FOUND_MESSAGE, withdrawConsent } from '@/lib/reviewModeration'
import { resolveProfile } from '@/lib/profile'

export const dynamic = 'force-dynamic'

/**
 * POST /api/reviews/withdraw — Sutikimo atšaukimas (spec #43 "Routes", ticket
 * R5 #50). Thin: `{ token }` → `withdrawConsent`.
 *
 * POST only, deliberately: there is no GET handler, so an email client's link
 * preview or a crawler can never erase a review. The withdrawal page POSTs here
 * only when the reviewer clicks its confirm button.
 *
 * No rate limiter: the token is 256 random bits, so guessing is hopeless, and
 * every failure — unknown, used, missing or malformed token, or a body that is
 * not JSON — gets the same neutral 404, revealing nothing.
 */
export async function POST(request: NextRequest) {
  if (!resolveProfile().reviews) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  let token: unknown = null
  try {
    token = ((await request.json()) as { token?: unknown })?.token ?? null
  } catch {
    token = null
  }

  try {
    const payload = await getPayload({ config: configPromise })
    const result = await withdrawConsent(payload, token)
    if ('error' in result) return NextResponse.json({ error: WITHDRAWAL_NOT_FOUND_MESSAGE }, { status: 404 })
    return NextResponse.json({ ok: true }, { status: 200 })
  } catch (err) {
    console.error('[reviews/withdraw] Unexpected error:', err)
    return NextResponse.json({ error: 'Įvyko klaida. Bandykite dar kartą.' }, { status: 500 })
  }
}
