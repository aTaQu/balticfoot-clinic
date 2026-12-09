import type { Payload } from 'payload'
import type { ClinicProfile } from './profile'

/**
 * Client directory matching + online find-or-create (map #14 / tickets #19, #24).
 *
 * This module is the single reusable home for the client-directory matching
 * rules. Everything that decides *which* client a query or a booking points at
 * lives here as a PURE function so it is unit-testable without booting Payload
 * (Vilnius-only collections cannot be registered in-process under the default
 * `siauliai` test profile — the same constraint T3/T4 hit). The admin search
 * route, and later the manual-booking picker (#18/T8), both reuse these pure
 * functions; only the thin DB wrapper at the bottom touches Payload.
 *
 * Behaviour is exactly the #19 prototype's (locked there): one query across
 * name + phone + email at once; phone-normalisation and diacritic-folding on by
 * default; partial matching (exact → starts-with → contains) with an optional
 * fuzzy tier; ranking exact > starts > contains > fuzzy, tie-broken by field
 * priority name > phone > email; empty query lists the directory A→Z. For
 * find-or-create, phone and email are the dedup keys (phone first, then email)
 * while name is lookup-only.
 */

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

/** The subset of a client the matcher needs. Works with populated docs or the
 *  trimmed rows the search route fetches. */
export interface ClientRecord {
  id: number | string
  name: string
  phone?: string | null
  email?: string | null
}

/** A person's details as submitted by the online booking widget. */
export interface SubmittedPatient {
  name?: string
  phone?: string | null
  email?: string | null
}

// ---------------------------------------------------------------------------
// Normalisation
// ---------------------------------------------------------------------------

/**
 * Fold diacritics and l-case, so `zukausk` matches `Žukauskas` without the user
 * typing Lithuanian letters. NFD decomposes `ž`→`z`+caron etc.; we strip the
 * combining marks (U+0300–U+036F) that result.
 */
export function foldForSearch(s: string | null | undefined): string {
  return (s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

/**
 * Canonicalise a Lithuanian phone number so the national and international
 * spellings of the same line compare equal (`8 600 12345` ≡ `+370 600 12345`)
 * while genuinely different numbers stay distinct. Returns a `+<digits>` string,
 * or `''` for empty input.
 *
 * - A leading `00` international prefix becomes `+` (`0037060012345` → `+370…`).
 * - An unprefixed 9-digit national number starting with `8` (LT mobile/landline)
 *   has its leading `8` replaced by the `370` country code.
 * - Anything else keeps its digits as-is under a `+`, so short search fragments
 *   (`600123`) survive for substring matching.
 */
export function normalizePhone(raw: string | null | undefined): string {
  const trimmed = (raw ?? '').trim()
  if (!trimmed) return ''
  const hadPlus = trimmed.startsWith('+')
  let digits = trimmed.replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('00')) {
    digits = digits.slice(2)
  } else if (!hadPlus && digits.startsWith('8') && digits.length === 9) {
    digits = '370' + digits.slice(1)
  }
  return '+' + digits
}

/** Digit-only canonical form, for phone substring comparison in search. */
function phoneDigits(raw: string | null | undefined): string {
  return normalizePhone(raw).replace(/\D/g, '')
}

// ---------------------------------------------------------------------------
// Search (staff directory box)
// ---------------------------------------------------------------------------

export type MatchStrength = 'exact' | 'starts-with' | 'contains' | 'fuzzy'
export type MatchField = 'name' | 'phone' | 'email'

export interface ClientSearchResult {
  client: ClientRecord
  /** Which field produced the best match, or null for an empty-query listing. */
  field: MatchField | null
  /** How it matched, or null for an empty-query listing. */
  strength: MatchStrength | null
}

export interface SearchOptions {
  /** `partial` (default) = exact → starts-with → contains. `exact` = exact only. */
  mode?: 'partial' | 'exact'
  /** Add a typo-tolerant fuzzy tier below the others. Off by default. */
  fuzzy?: boolean
}

const STRENGTH_RANK: Record<MatchStrength, number> = {
  exact: 4,
  'starts-with': 3,
  contains: 2,
  fuzzy: 1,
}
const FIELD_PRIORITY: Record<MatchField, number> = { name: 3, phone: 2, email: 1 }

/** Levenshtein edit distance between two strings. */
function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const curr = [i]
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost)
    }
    prev = curr
  }
  return prev[b.length]
}

/** Edit-distance budget for a query of this length — tolerant enough for a
 *  one-letter typo or a single transposition (2 edits in plain Levenshtein). */
function fuzzyThreshold(len: number): number {
  return Math.ceil(len / 3)
}

/** Best textual match of a folded query against a folded field value and its
 *  whitespace/`@`/`.`-separated tokens (so `gmial` can hit the `gmail` token). */
function textStrength(
  queryFolded: string,
  fieldValue: string | null | undefined,
  { partial, fuzzy }: { partial: boolean; fuzzy: boolean },
): MatchStrength | null {
  const folded = foldForSearch(fieldValue)
  if (!folded || !queryFolded) return null
  if (folded === queryFolded) return 'exact'
  if (!partial) {
    // exact-only mode: still allow fuzzy if enabled
    return fuzzy && fuzzyMatch(queryFolded, folded) ? 'fuzzy' : null
  }
  if (folded.startsWith(queryFolded)) return 'starts-with'
  if (folded.includes(queryFolded)) return 'contains'
  if (fuzzy && fuzzyMatch(queryFolded, folded)) return 'fuzzy'
  return null
}

function fuzzyMatch(queryFolded: string, folded: string): boolean {
  const budget = fuzzyThreshold(queryFolded.length)
  if (levenshtein(queryFolded, folded) <= budget) return true
  const tokens = folded.split(/[^a-z0-9]+/).filter(Boolean)
  return tokens.some((tok) => levenshtein(queryFolded, tok) <= budget)
}

function phoneStrength(queryRaw: string, phone: string | null | undefined): MatchStrength | null {
  const field = phoneDigits(phone)
  const q = phoneDigits(queryRaw)
  if (!field || !q) return null
  if (field === q) return 'exact'
  if (field.startsWith(q)) return 'starts-with'
  if (field.includes(q)) return 'contains'
  return null
}

/**
 * Search the directory. Returns the best match per client, ranked
 * (strength > field-priority > name A→Z). An empty query lists every client
 * A→Z with `field`/`strength` null.
 */
export function searchClients(
  query: string,
  clients: ClientRecord[],
  options: SearchOptions = {},
): ClientSearchResult[] {
  const q = (query ?? '').trim()
  const byName = (a: ClientRecord, b: ClientRecord) =>
    a.name.localeCompare(b.name, 'lt') || compareId(a.id, b.id)

  if (!q) {
    return [...clients].sort(byName).map((client) => ({ client, field: null, strength: null }))
  }

  const partial = (options.mode ?? 'partial') === 'partial'
  const fuzzy = options.fuzzy ?? false
  const queryFolded = foldForSearch(q)

  const results: ClientSearchResult[] = []
  for (const client of clients) {
    const candidates: { field: MatchField; strength: MatchStrength }[] = []
    const nameS = textStrength(queryFolded, client.name, { partial, fuzzy })
    if (nameS) candidates.push({ field: 'name', strength: nameS })
    const phoneS = phoneStrength(q, client.phone)
    if (phoneS) candidates.push({ field: 'phone', strength: phoneS })
    const emailS = textStrength(queryFolded, client.email, { partial, fuzzy })
    if (emailS) candidates.push({ field: 'email', strength: emailS })
    if (!candidates.length) continue

    // Best field for this client: strongest, tie-broken by field priority.
    candidates.sort(
      (a, b) =>
        STRENGTH_RANK[b.strength] - STRENGTH_RANK[a.strength] ||
        FIELD_PRIORITY[b.field] - FIELD_PRIORITY[a.field],
    )
    results.push({ client, field: candidates[0].field, strength: candidates[0].strength })
  }

  results.sort((a, b) => {
    const s = STRENGTH_RANK[b.strength!] - STRENGTH_RANK[a.strength!]
    if (s) return s
    const f = FIELD_PRIORITY[b.field!] - FIELD_PRIORITY[a.field!]
    if (f) return f
    return byName(a.client, b.client)
  })
  return results
}

function compareId(a: number | string, b: number | string): number {
  return String(a).localeCompare(String(b), undefined, { numeric: true })
}

// ---------------------------------------------------------------------------
// Find-or-create dedup (online booking)
// ---------------------------------------------------------------------------

/**
 * Decide which existing client a submitted booking points at, for find-or-create.
 * Dedup keys are phone then email (name never dedups). Phone wins: if the
 * submitted phone matches a client, that client is returned even when the email
 * matches a *different* client. Returns the matched client, or null to create.
 *
 * Pure and deterministic — the DB wrapper only applies this decision.
 */
export function matchClientForBooking(
  submitted: SubmittedPatient,
  clients: ClientRecord[],
): ClientRecord | null {
  const phone = phoneDigits(submitted.phone)
  if (phone) {
    const byPhone = clients.find((c) => phoneDigits(c.phone) === phone)
    if (byPhone) return byPhone // phone wins over any email match
  }
  const email = foldForSearch(submitted.email)
  if (email) {
    const byEmail = clients.find((c) => foldForSearch(c.email) === email)
    if (byEmail) return byEmail
  }
  return null
}

// ---------------------------------------------------------------------------
// DB wrapper (the only Payload-touching code)
// ---------------------------------------------------------------------------

// 'clients' is a Vilnius-only collection; the generated CollectionSlug type
// (built under the default siauliai profile) omits it, so access is cast.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CLIENTS = 'clients' as any

/**
 * Online find-or-create for `createBooking` (ticket #24). Call ONLY when
 * `profile.clients` is true — under `siauliai` the collection is unregistered
 * and this is never reached, so the Šiauliai booking path is unchanged.
 *
 * Matches an existing client by normalised phone, else email (see
 * `matchClientForBooking`); links it WITHOUT mutating it. No match → creates a
 * new client from the submitted details with `createdBy` null (self-created
 * online). Returns the client id to store on the booking, or null if there is
 * nothing to key on (no phone and no email — createBooking rejects that earlier,
 * so it is only a defensive guard here).
 *
 * The booking keeps its own frozen `patient*` snapshot; this never reads those
 * fields back from the client.
 */
export async function findOrCreateClientForBooking(
  payload: Payload,
  submitted: SubmittedPatient,
): Promise<number | string | null> {
  const phone = (submitted.phone ?? '').trim()
  const email = (submitted.email ?? '').trim()
  const name = (submitted.name ?? '').trim()
  if (!phone && !email) return null

  // Bounded fetch of the directory; a single clinic's client list is small and
  // the precise, diacritic-/phone-aware dedup must run in memory (SQL can't
  // honour the normalisation). The ranking for the staff box runs the same way.
  const existing = await payload.find({
    collection: CLIENTS,
    limit: 10_000,
    depth: 0,
  })
  const clients = existing.docs as unknown as ClientRecord[]

  const match = matchClientForBooking({ phone, email, name }, clients)
  if (match) return match.id // link without mutating

  const created = await payload.create({
    collection: CLIENTS,
    data: {
      name: name || 'Pacientas',
      phone: phone || undefined,
      email: email || undefined,
      // createdBy left unset → null (self-created online; no req.user here).
    },
  })
  return created.id
}
