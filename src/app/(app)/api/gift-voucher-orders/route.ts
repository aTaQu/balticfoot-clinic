import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { placeGiftVoucherOrder } from '@/lib/giftVoucherOrder'
import { resolveProfile } from '@/lib/profile'
import { clientIp, createRateLimiter } from '@/lib/rateLimiter'

export const dynamic = 'force-dynamic'

// 5 orders per hour per IP (#57), counted before any other check so a flood
// never reaches the DB. Same trade-offs as the reviews limiter.
const limiter = createRateLimiter({ limit: 5, windowMs: 60 * 60 * 1000 })

/**
 * POST /api/gift-voucher-orders — spec #61, ticket G3 (#64). Thin: limiter → placeGiftVoucherOrder.
 * Not `/api/gift-vouchers`: that is where the admin saves the collection, and a
 * route here would take its place.
 */
export async function POST(request: NextRequest) {
  if (!resolveProfile().giftCards) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  if (!limiter.hit(clientIp(request.headers))) {
    return NextResponse.json(
      { error: 'Per daug bandymų. Pabandykite vėl po valandos.' },
      { status: 429 },
    )
  }

  let body: Record<string, unknown> | null
  try {
    body = (await request.json()) as Record<string, unknown> | null
  } catch {
    body = null
  }
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Netinkamas užklausos formatas.' }, { status: 400 })
  }

  const str = (v: unknown) => (typeof v === 'string' ? v : '')

  try {
    const payload = await getPayload({ config: configPromise })
    const result = await placeGiftVoucherOrder(payload, {
      amount: body.amount,
      buyerName: str(body.buyerName),
      buyerEmail: str(body.buyerEmail),
      recipientName: str(body.recipientName),
      acceptTerms: body.acceptTerms,
      honeypot: str(body.website),
    })

    if ('error' in result) {
      return NextResponse.json(
        { error: result.error, fieldErrors: result.fieldErrors },
        { status: result.status },
      )
    }
    // A dropped honeypot submission also gets 201, just without an order in it.
    return NextResponse.json({ order: result.order }, { status: 201 })
  } catch (err) {
    console.error('[gift-vouchers] Unexpected error:', err)
    return NextResponse.json({ error: 'Įvyko klaida. Bandykite dar kartą.' }, { status: 500 })
  }
}
