import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { isAdmin } from '@/lib/access'
import { resolveProfile } from '@/lib/profile'
import { searchClients, type ClientRecord } from '@/lib/clients'

export const dynamic = 'force-dynamic'

/**
 * Staff client-directory search (#19). Authenticated admin endpoint; Vilnius
 * only (gated on `profile.clients`). Fetches the directory and runs the shared
 * pure matcher (`searchClients`) so the ranking/annotation behaviour is exactly
 * the unit-tested rules. A single clinic's directory is small, so the bounded
 * in-memory match is both correct (SQL cannot honour phone-normalisation /
 * diacritic-folding) and cheap.
 */
export async function GET(request: NextRequest) {
  try {
    const profile = resolveProfile()
    if (!profile.clients) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const payload = await getPayload({ config: configPromise })
    const { user } = await payload.auth({ headers: request.headers })
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (!isAdmin(user)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { searchParams } = request.nextUrl
    const q = searchParams.get('q') ?? ''
    const mode = searchParams.get('mode') === 'exact' ? 'exact' : 'partial'
    const fuzzy = searchParams.get('fuzzy') === 'true'

    const found = await payload.find({
      // 'clients' is Vilnius-only; the siauliai-shaped CollectionSlug omits it.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      collection: 'clients' as any,
      limit: 10_000,
      depth: 0,
    })
    const clients = found.docs as unknown as ClientRecord[]

    const results = searchClients(q, clients, { mode, fuzzy }).map((r) => ({
      id: r.client.id,
      name: r.client.name,
      phone: r.client.phone ?? null,
      email: r.client.email ?? null,
      field: r.field,
      strength: r.strength,
    }))

    return NextResponse.json({ results }, { status: 200 })
  } catch (err) {
    console.error('[admin/clients/search] Unexpected error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
