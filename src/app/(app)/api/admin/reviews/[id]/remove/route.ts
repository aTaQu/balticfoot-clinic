import { NextRequest, NextResponse } from 'next/server'
import { parseAdminRequest } from '../../../parseAdminRequest'
import { removeReview } from '@/lib/reviewModeration'

export const dynamic = 'force-dynamic'

/**
 * Pašalinti (R4 #49): body `{ reason, note? }`. Rules live in `removeReview`; the
 * `author_withdrawal` ground erases at once instead of hiding (R5 #50).
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const parsed = await parseAdminRequest(request, params)
    if ('response' in parsed) return parsed.response

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const reason = typeof body.reason === 'string' ? body.reason : ''
    const note = typeof body.note === 'string' ? body.note : null

    const result = await removeReview(parsed.payload, parsed.id, parsed.userId, reason, note)

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }
    return NextResponse.json(result, { status: 200 })
  } catch (err) {
    console.error('[admin/reviews/remove] Unexpected error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
