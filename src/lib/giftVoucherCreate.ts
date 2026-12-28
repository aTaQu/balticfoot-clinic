import { ValidationError, type Payload, type PayloadRequest } from 'payload'
import { sql } from '@payloadcms/db-postgres'
import { resolveProfile } from './profile'
import {
  PAYMENT_DAYS,
  addDays,
  nextVoucherNumber,
  normaliseVoucherNumber,
  parseVoucherNumber,
  storedDay,
  vilniusDay,
} from './giftVoucherRules'

/**
 * What every new gift voucher goes through, whoever creates it (spec #61
 * "Numbering" and "Behaviour"): origin, first status, valid-until date, number.
 * Called from the collection's create hook, inside the create's transaction.
 */

type Data = Record<string, unknown>

// `gift-vouchers` is absent from CollectionSlug until types regenerate as Vilnius.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const VOUCHERS = 'gift-vouchers' as any

const fail = (req: PayloadRequest, path: string, message: string) =>
  new ValidationError({ collection: VOUCHERS, errors: [{ path, message }], req }, req.t)

/** Serialises number allocation: held until the surrounding transaction ends. */
const NUMBERING_LOCK = 61_2026

/**
 * The connection of an open transaction: the adapter keeps each one's in
 * `sessions`. A lock taken on any other connection protects nothing, so refuse.
 */
export function transactionDb(payload: Payload, id: string | number | null | undefined) {
  const { sessions } = payload.db as unknown as {
    sessions: Record<string, { db: { execute: (q: unknown) => Promise<unknown> } } | undefined>
  }
  const session = id == null ? undefined : sessions[String(id)]
  if (!session) throw new Error('[giftVouchers] needs an open transaction')
  return session.db
}

async function lockNumbering(req: PayloadRequest): Promise<void> {
  const db = transactionDb(req.payload, await req.transactionID)
  await db.execute(sql`SELECT pg_advisory_xact_lock(${NUMBERING_LOCK})`)
}

async function allocateNumber(req: PayloadRequest, prefix: string, year: number): Promise<string> {
  // Two orders at the same moment would otherwise both read the same highest
  // number; the second now waits here until the first has committed.
  await lockNumbering(req)
  const { docs } = await req.payload.find({
    collection: VOUCHERS,
    where: { number: { like: `${prefix}-${year}-` } },
    select: { number: true },
    depth: 0,
    pagination: false,
    req,
  })
  return nextVoucherNumber(prefix, year, docs.map((d) => String((d as Data).number)))
}

export async function prepareNewVoucher(data: Data, req: PayloadRequest): Promise<Data> {
  const { giftCards } = resolveProfile()
  if (!giftCards) throw new Error('[giftVouchers] not enabled for this clinic')
  const { numberPrefix } = giftCards

  // Only the order module can say `online`: the field is closed to the API, so
  // for a staff member it arrives empty whatever their browser sent.
  const online = data.source === 'online'
  const orderedAt = (data.orderedAt as string | undefined) ?? new Date().toISOString()

  const settings = data.validUntil
    ? null
    : await req.payload.findGlobal({ slug: 'clinic-settings', depth: 0, req })
  // Copied, not referenced: changing the setting never alters a sold coupon.
  const validUntil = data.validUntil ?? settings?.giftVouchers?.validUntil
  if (!validUntil) {
    throw fail(req, 'validUntil', 'Įrašykite datą arba nustatykite ją Klinikos nustatymuose.')
  }

  const typed = normaliseVoucherNumber(data.number)
  if (typed) {
    if (!parseVoucherNumber(numberPrefix, typed)) {
      throw fail(req, 'number', `Numeris turi būti tokio pavidalo: ${numberPrefix}-2026-001.`)
    }
    const { totalDocs } = await req.payload.count({
      collection: VOUCHERS,
      where: { number: { equals: typed } },
      req,
    })
    if (totalDocs > 0) throw fail(req, 'number', `Kuponas ${typed} jau įvestas.`)
  }

  return {
    ...data,
    recipientName: typeof data.recipientName === 'string' ? data.recipientName.trim() : data.recipientName,
    orderedAt,
    validUntil,
    number: typed ?? (await allocateNumber(req, numberPrefix, Number(vilniusDay(orderedAt).slice(0, 4)))),
    ...(online
      ? {
          status: 'awaiting_payment',
          paymentDueAt: storedDay(addDays(vilniusDay(orderedAt), PAYMENT_DAYS)),
        }
      : // A sale outside the site is paid on the spot, or was before it was entered.
        { source: 'staff', status: 'active', paidAt: orderedAt, paidBy: req.user?.id ?? null }),
  }
}
