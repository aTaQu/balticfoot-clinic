// Labels for the Vilnius "Paslaugos ir kainos" table, built from the admin's
// numbers so the table can never disagree with the booking wizard.
//
// Price → { amount, note }; the cell prints the note as a smaller line under
// the amount:
//   price 60                       → "60 €"
//   price 60, priceFrom            → "nuo 60 €"
//   price 60, priceTo 80           → "60–80 €"   (a range ignores "nuo")
//   priceNote "už nagą"            → note "už nagą"
// Duration:
//   duration 30                    → "30 min"
//   duration 60, durationTo 120    → "1–2 h"
//   duration 30, durationTo 60     → "30 min – 1 h"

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
}): PriceLabel {
  const to = upper(s.price, s.priceTo)
  const amount =
    to !== null
      ? `${euros(s.price)}–${euros(to)} €`
      : `${s.priceFrom ? 'nuo ' : ''}${euros(s.price)} €`
  // On its own line a leading separator (", antras nagas…") reads as a typo.
  const note = s.priceNote?.trim().replace(/^[,;:–-]\s*/, '') || null
  return { amount, note }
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
