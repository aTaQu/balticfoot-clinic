import { NextRequest, NextResponse } from 'next/server'
import { parseAdminRequest } from '../../../parseAdminRequest'
import { giftVoucherPdf } from '@/lib/giftVouchers'
import { resolveProfile } from '@/lib/profile'

export const dynamic = 'force-dynamic'

/** Atsisiųsti PDF (G4 #65). A GET, so the admin button is a plain download link. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!resolveProfile().giftCards) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  try {
    const parsed = await parseAdminRequest(request, params)
    if ('response' in parsed) return parsed.response

    const result = await giftVoucherPdf(parsed.payload, parsed.id)

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }
    return new NextResponse(new Uint8Array(result.pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${result.name}"`,
        // It names a person: no copies in caches.
        'Cache-Control': 'private, no-store',
      },
    })
  } catch (err) {
    console.error('[admin/gift-vouchers/pdf] Unexpected error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
