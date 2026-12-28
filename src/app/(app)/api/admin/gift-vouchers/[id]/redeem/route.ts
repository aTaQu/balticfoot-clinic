import { NextRequest, NextResponse } from 'next/server'
import { parseAdminRequest } from '../../../parseAdminRequest'
import { redeemGiftVoucher } from '@/lib/giftVouchers'
import { resolveProfile } from '@/lib/profile'

export const dynamic = 'force-dynamic'

/** Panaudoti (G1 #62): no body. Rules live in `redeemGiftVoucher`. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!resolveProfile().giftCards) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  try {
    const parsed = await parseAdminRequest(request, params)
    if ('response' in parsed) return parsed.response

    const result = await redeemGiftVoucher(parsed.payload, parsed.id, parsed.userId)

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }
    return NextResponse.json(result, { status: 200 })
  } catch (err) {
    console.error('[admin/gift-vouchers/redeem] Unexpected error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
