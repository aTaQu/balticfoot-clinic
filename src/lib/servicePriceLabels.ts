// Price and duration labels for both clinics' price lists, built from the
// admin's numbers so a list can never disagree with the booking wizard.
//
// Price → { amount, note }. Vilnius prints the note as a smaller line under the
// amount; Šiauliai prints it on the same line ("nuo 50 € / 1 nagas"):
//   price 60                       → "60 €"
//   price 60, priceFrom            → "nuo 60 €"
//   price 60, priceTo 80           → "60–80 €"   (a range ignores "nuo")
//   priceNote "už nagą"            → note "už nagą"
// Šiauliai only: priceVeneta 70 on price 50 → Veneta "70 €", Lina "50 €".
// Duration:
//   duration 30                    → "30 min"
//   duration 60, durationTo 120    → "1–2 h"
//   duration 30, durationTo 60     → "30 min – 1 h"

// A service with options (`serviceOptions.ts`) shows its cheapest one, "nuo 50 €",
// and each option then has its own amount, note and duration.

import { serviceOptions, type ServiceOption } from './serviceOptions'

/** A "to" counts only when it is a number above the "from". */
function upper(from: number, to: number | null | undefined): number | null {
  return typeof to === 'number' && to > from ? to : null
}

function euros(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ',')
}

export interface PriceLabel {
  amount: string
  /** Printed under the amount; null when the admin left it empty. */
  note: string | null
}

export function formatPriceLabel(s: {
  price: number
  priceFrom?: boolean | null
  priceTo?: number | null
  priceNote?: string | null
  options?: ServiceOption[] | null
}): PriceLabel {
  const options = serviceOptions(s)
  if (options.length > 0) {
    return { amount: `nuo ${euros(Math.min(...options.map((o) => o.price)))} €`, note: null }
  }
  const to = upper(s.price, s.priceTo)
  const amount =
    to !== null
      ? `${euros(s.price)}–${euros(to)} €`
      : `${s.priceFrom ? 'nuo ' : ''}${euros(s.price)} €`
  // On its own line a leading separator (", antras nagas…") reads as a typo.
  const note = s.priceNote?.trim().replace(/^[,;:–-]\s*/, '') || null
  return { amount, note }
}

/** An option's price in the booking form: a range reads "nuo 120 €" there. */
export function formatFormPrice(o: ServiceOption): string {
  const ranged = upper(o.price, o.priceTo) !== null
  const { amount, note } = formatPriceLabel({ ...o, priceTo: null, priceFrom: ranged || o.priceFrom })
  return note ? `${amount} ${note}` : amount
}

type PriceFields = Parameters<typeof formatPriceLabel>[0]

function inline(s: PriceFields): string {
  const { amount, note } = formatPriceLabel(s)
  return note ? `${amount} ${note}` : amount
}

/** Veneta's and Lina's prices, or null when the service has one price for both. */
export function specialistPrices(
  s: PriceFields & { priceVeneta?: number | null },
): { veneta: string; lina: string } | null {
  if (typeof s.priceVeneta !== 'number') return null
  return {
    veneta: inline({ ...s, price: s.priceVeneta, priceTo: null }),
    lina: inline(s),
  }
}

/** The whole price on one line. */
export function formatPriceText(s: PriceFields & { priceVeneta?: number | null }): string {
  const split = specialistPrices(s)
  return split ? `Pas Venetą – ${split.veneta} / Pas Liną – ${split.lina}` : inline(s)
}

function minutes(m: number): string {
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const rest = m % 60
  return rest === 0 ? `${h} h` : `${h} h ${rest} min`
}

export function formatDurationLabel(duration: number, durationTo?: number | null): string {
  const to = upper(duration, durationTo)
  if (to === null) return minutes(duration)
  if (to < 60) return `${duration}–${to} min`
  if (duration % 60 === 0 && to % 60 === 0) return `${duration / 60}–${to / 60} h`
  return `${minutes(duration)} – ${minutes(to)}`
}

/** Always in minutes, as the client writes them: "60–80 min", not "1 h – 1 h 20 min". */
function minuteRange(from: number, to: number): string {
  return from < to ? `${from}–${to} min` : `${to} min`
}

/** "30–50 min": the shown range, whose upper end is what gets reserved. */
export function formatOptionDuration(o: ServiceOption): string {
  return minuteRange(o.durationFrom ?? o.duration, o.duration)
}

/** From the shortest option to the longest, for a service with options. */
export function formatOptionsDuration(options: ServiceOption[]): string {
  return minuteRange(
    Math.min(...options.map((o) => o.durationFrom ?? o.duration)),
    Math.max(...options.map((o) => o.duration)),
  )
}
