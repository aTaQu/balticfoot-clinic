import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { confirmWithdrawal, previewWithdrawal } from '@/lib/giftVoucherWithdrawal'
import { resolveProfile } from '@/lib/profile'
import { clientIp, createRateLimiter } from '@/lib/rateLimiter'

export const dynamic = 'force-dynamic'

// 10 attempts per hour per IP (#60). Coupon numbers run in sequence, so this is
// what stops someone trying email addresses against them. Checking the details
// tells as much as confirming does, so both steps count.
const limiter = createRateLimiter({ limit: 10, windowMs: 60 * 60 * 1000 })

/**
 * POST /api/gift-voucher-withdrawals — spec #61, ticket G5 (#66). Only
 * `confirm: true` withdraws; anything else answers with the summary.
 */
export async function POST(request: NextRequest) {
  if (!resolveProfile().giftCards) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  if (!limiter.hit(clientIp(request.headers))) {
    return NextResponse.json(
      { error: 'Per daug bandymų. Pabandykite vėl po valandos arba parašykite mums.' },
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
  const input = {
    name: str(body.name),
    number: str(body.number),
    email: str(body.email),
    honeypot: str(body.website),
  }

  try {
    const payload = await getPayload({ config: configPromise })
    const result =
      body.confirm === true ? await confirmWithdrawal(payload, input) : await previewWithdrawal(payload, input)

    if ('error' in result) {
      return NextResponse.json(
        { error: result.error, fieldErrors: 'fieldErrors' in result ? result.fieldErrors : undefined },
        { status: result.status },
      )
    }
    return NextResponse.json(result)
  } catch (err) {
    console.error('[gift-voucher-withdrawals] Unexpected error:', err)
    return NextResponse.json({ error: 'Įvyko klaida. Bandykite dar kartą.' }, { status: 500 })
  }
}
