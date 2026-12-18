import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { submitReview } from '@/lib/reviews'
import { resolveProfile } from '@/lib/profile'
import { clientIp, createRateLimiter } from '@/lib/rateLimiter'

export const dynamic = 'force-dynamic'

// 3 submissions per hour per IP (#41), counted before any other check so a
// flood never reaches the DB. Per-process memory: the IP is never stored, and
// the window resets on deploy (accepted — one Railway replica).
const limiter = createRateLimiter({ limit: 3, windowMs: 60 * 60 * 1000 })

/** POST /api/reviews — spec #43 "Routes", ticket R2 (#47). Thin: limiter → submitReview. */
export async function POST(request: NextRequest) {
  if (!resolveProfile().reviews) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  if (!limiter.hit(clientIp(request.headers))) {
    return NextResponse.json(
      { error: 'Per daug bandymų. Pabandykite vėl po valandos.' },
      { status: 429 },
    )
  }

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Netinkamas užklausos formatas.' }, { status: 400 })
  }

  const str = (v: unknown) => (typeof v === 'string' ? v : '')

  try {
    const payload = await getPayload({ config: configPromise })
    const result = await submitReview(payload, {
      practitioner:
        typeof body.practitioner === 'string' || typeof body.practitioner === 'number'
          ? body.practitioner
          : null,
      firstName: str(body.firstName),
      surname: str(body.surname),
      email: str(body.email),
      text: str(body.text),
      consentPublish: body.consentPublish === true,
      consentDeclaration: body.consentDeclaration === true,
      honeypot: str(body.website),
    })

    if ('error' in result) {
      return NextResponse.json(
        { error: result.error, fieldErrors: result.fieldErrors },
        { status: result.status },
      )
    }
    // Same response for a real and a honeypot-dropped submission; no id leaks.
    return NextResponse.json({ ok: true }, { status: 201 })
  } catch (err) {
    console.error('[reviews] Unexpected error:', err)
    return NextResponse.json({ error: 'Įvyko klaida. Bandykite dar kartą.' }, { status: 500 })
  }
}
