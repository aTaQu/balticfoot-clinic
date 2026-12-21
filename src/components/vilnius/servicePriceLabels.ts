// Labels for the Vilnius "Paslaugos ir kainos" table, built from the admin's
// numbers so the table can never disagree with the booking wizard.
//
//   price 60                       → "60 €"
//   price 60, priceTo 80           → "60–80 €"
//   + priceUnit "už nagą"          → "60–80 € už nagą"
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

export function formatPriceLabel(
  price: number,
  priceTo?: number | null,
  priceUnit?: string | null,
): string {
  const to = upper(price, priceTo)
  const amount = to === null ? `${euros(price)} €` : `${euros(price)}–${euros(to)} €`
  const unit = priceUnit?.trim()
  return unit ? `${amount} ${unit}` : amount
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
