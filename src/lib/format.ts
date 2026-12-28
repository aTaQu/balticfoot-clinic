const MONTHS_GEN = [
  'sausio', 'vasario', 'kovo', 'balandžio', 'gegužės',
  'birželio', 'liepos', 'rugpjūčio', 'rugsėjo', 'spalio', 'lapkričio', 'gruodžio',
]

// "2026-04-15" or "2026-04-15T10:00:00.000Z" → "2026 m. balandžio 15 d."
export function formatDateLT(isoDate: string): string {
  const datePart = isoDate.split('T')[0]
  const [y, m, d] = datePart.split('-').map(Number)
  const month = MONTHS_GEN[m - 1] ?? datePart
  return `${y} m. ${month} ${d} d.`
}

const MONTHS_NOM = [
  'sausis', 'vasaris', 'kovas', 'balandis', 'gegužė', 'birželis',
  'liepa', 'rugpjūtis', 'rugsėjis', 'spalis', 'lapkritis', 'gruodis',
]

const VILNIUS_YEAR_MONTH = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Vilnius',
  year: 'numeric',
  month: '2-digit',
})

// Month + year, nominative month: "2026 m. gruodis" (public review dates, #42).
// A plain "YYYY-MM-DD" is taken as-is; a timestamp (Payload `createdAt`) or Date
// is read in Europe/Vilnius, the clinic's time zone.
export function formatMonthYearLT(input: string | Date): string {
  let year: number
  let month: number
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    ;[year, month] = input.split('-').map(Number)
  } else {
    const parts = VILNIUS_YEAR_MONTH.formatToParts(new Date(input))
    year = Number(parts.find((p) => p.type === 'year')?.value)
    month = Number(parts.find((p) => p.type === 'month')?.value)
  }
  return `${year} m. ${MONTHS_NOM[month - 1]}`
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min.`
  const h = minutes / 60
  const hStr = Number.isInteger(h) ? String(h) : h.toFixed(1).replace('.', ',')
  return `${hStr} val.`
}

const DAY_SHORT_LT: Record<string, string> = {
  monday: 'Pr', tuesday: 'An', wednesday: 'Tr',
  thursday: 'Kt', friday: 'Pn', saturday: 'Št',
}

/** ClinicSettings `openDays` → "Pr–Pn" (first to last), or one day on its own. */
export function formatOpenDays(openDays: string[]): string {
  const short = (day: string | undefined) => DAY_SHORT_LT[day ?? ''] ?? day ?? ''
  const first = short(openDays[0])
  return openDays.length > 1 ? `${first}–${short(openDays[openDays.length - 1])}` : first
}
