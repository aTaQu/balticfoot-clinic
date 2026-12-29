// Service options: what one service costs, and how long it takes, by the number
// or size of the nails ("2 nagai", "Didelis nagas"). Entered per service in the
// admin; a service without options is booked by its own price and duration.
//
// Pure, so the booking form, the server and the admin all use the same rules.

export interface ServiceOption {
  label: string
  /** EUR. */
  price: number
  priceFrom?: boolean | null
  priceTo?: number | null
  priceNote?: string | null
  /** Minutes, shown only ("30–50 min"). */
  durationFrom?: number | null
  /** Minutes the booking takes in the calendar: the upper end of the range. */
  duration: number
}

type WithOptions = { options?: ServiceOption[] | null }

export const DEFAULT_OPTIONS_QUESTION = 'Kiek nagų reikia tvarkyti?'

export const CONSULTATION_SLUG = 'konsultacija'

/** "Nežinau, kokios procedūros man reikia": the consultation, with extra time
 *  reserved so the treatment can follow in the same visit. A service of its own,
 *  so its price, time and text are edited in the admin. The booking form shows it
 *  apart from the others; the price list and sitemap leave it out. */
export const UNKNOWN_SERVICE_SLUG = 'nezinau-kokios-proceduros'

export function serviceOptions(service: WithOptions | null | undefined): ServiceOption[] {
  return service?.options ?? []
}

/** Options are identified by their label, which is unique within a service. */
export function findServiceOption(
  service: WithOptions | null | undefined,
  label: unknown,
): ServiceOption | null {
  if (typeof label !== 'string' || !label.trim()) return null
  return serviceOptions(service).find((o) => o.label.trim() === label.trim()) ?? null
}

/** "Įaugusio nago korekcija, 2 nagai", for emails, the calendar and summaries. */
export function withOptionLabel(serviceName: string, optionLabel: string | null | undefined): string {
  return serviceName && optionLabel ? `${serviceName}, ${optionLabel}` : serviceName
}

/** Labels identify options, so two equal ones would make a booking ambiguous. */
export function hasDuplicateLabels(options: { label?: string | null }[]): boolean {
  const labels = options.map((o) => o.label?.trim().toLowerCase()).filter(Boolean)
  return new Set(labels).size !== labels.length
}
