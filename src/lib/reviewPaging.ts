import { foldForSearch } from './clients'

/**
 * Pure helpers for the public reviews display (spec #43, ticket R3 #48):
 * `/atsiliepimai` per-Specialistas paging URLs and the Lithuanian wording that
 * depends on a number or a name.
 *
 * Paging is plain server-rendered links (#42, no JavaScript): each Specialistas
 * has her own query param (`?veneta=2`), and a pager link changes only hers, so
 * paging one Specialistas never resets another.
 */

export const REVIEWS_PATH = '/atsiliepimai'

/** Anchor id of a Specialistas' section on `/atsiliepimai` (R2's thank-you links here). */
export function specialistAnchor(id: number): string {
  return `specialistas-${id}`
}

/** First word of a name. */
function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? ''
}

/**
 * Query-param key per Specialistas: her first name, diacritics folded and
 * lowercased (`Žydrūnė` → `zydrune`). If two share a first name, both get
 * `-<id>` appended; a name with no usable letters becomes `specialiste-<id>`.
 */
export function reviewPageParamKeys(
  specialists: { id: number; name: string }[],
): Map<number, string> {
  const base = new Map(
    specialists.map((s) => [s.id, foldForSearch(firstName(s.name)).replace(/[^a-z0-9]/g, '')]),
  )
  const uses = new Map<string, number>()
  for (const key of base.values()) uses.set(key, (uses.get(key) ?? 0) + 1)
  return new Map(
    specialists.map((s) => {
      const key = base.get(s.id) ?? ''
      if (key === '') return [s.id, `specialiste-${s.id}`]
      return [s.id, (uses.get(key) ?? 0) > 1 ? `${key}-${s.id}` : key]
    }),
  )
}

type SearchParams = Record<string, string | string[] | undefined>

/** Requested page per Specialistas id; only positive whole numbers count. */
export function readReviewPages(
  searchParams: SearchParams,
  keys: Map<number, string>,
): Record<number, number> {
  const pages: Record<number, number> = {}
  for (const [id, key] of keys) {
    const raw = searchParams[key]
    const value = Array.isArray(raw) ? raw[0] : raw
    if (value && /^\d+$/.test(value) && Number(value) >= 1) pages[id] = Number(value)
  }
  return pages
}

/**
 * Pager link: `page` for one Specialistas, every other Specialistas' current
 * page kept, page 1 written as no param (one URL per page), anchored to her
 * section.
 */
export function reviewPageHref(
  current: Record<number, number>,
  keys: Map<number, string>,
  specialistId: number,
  page: number,
): string {
  const pages = { ...current, [specialistId]: page }
  const params = new URLSearchParams()
  for (const [id, key] of keys) {
    const p = pages[id]
    if (p && p > 1) params.set(key, String(p))
  }
  const query = params.toString()
  return `${REVIEWS_PATH}${query ? `?${query}` : ''}#${specialistAnchor(specialistId)}`
}

/** "1 atsiliepimas", "2 atsiliepimai", "10 atsiliepimų" — Lithuanian count agreement. */
export function reviewsCountLabel(n: number): string {
  const lastTwo = n % 100
  const last = n % 10
  if (last === 1 && lastTwo !== 11) return `${n} atsiliepimas`
  if (last >= 2 && (lastTwo < 10 || lastTwo >= 20)) return `${n} atsiliepimai`
  return `${n} atsiliepimų`
}

/**
 * Accusative of the first name, for "Apie Venetą atsiliepimų dar nėra":
 * -a → -ą, -ė → -ę, -as → -ą, -is/-ys → -į, -us → -ų. An ending outside these
 * (e.g. a foreign name) is left as it is rather than guessed.
 */
export function firstNameAccusativeLT(name: string): string {
  const first = firstName(name)
  const rules: [RegExp, string][] = [
    [/as$/, 'ą'],
    [/[iy]s$/, 'į'],
    [/us$/, 'ų'],
    [/a$/, 'ą'],
    [/ė$/, 'ę'],
  ]
  for (const [ending, replacement] of rules) {
    if (ending.test(first)) return first.replace(ending, replacement)
  }
  return first
}
