import { resolveProfile } from './profile'

// Site URL — used for canonical URLs and Open Graph.
//
// `NEXT_PUBLIC_SITE_URL` is inlined by Next at BUILD time (set per clinic as a
// Docker build ARG — see Dockerfile), so the literal `process.env.NEXT_PUBLIC_SITE_URL`
// reference must be kept verbatim for that inlining to fire. When it is unset or
// empty — the live Šiauliai deploy, which sets nothing new — SITE_URL falls back
// to the active clinic profile's siteUrl (Šiauliai's being today's live domain,
// Vilnius's being podotorium.lt). `||` (not `??`) so the empty string the
// ARG expands to when unpassed also falls through to the profile default.
//
// The value is trimmed and any trailing slash dropped: a Railway variable pasted
// with a trailing newline once put "…lt\n/" into every canonical, sitemap URL
// and the robots.txt Sitemap line. Paths are always appended as "/…".
export const SITE_URL = (
  (process.env.NEXT_PUBLIC_SITE_URL ?? '').trim() || resolveProfile().site.siteUrl
).replace(/\/+$/, '')

// Date and calendar helpers — used by BookingWizard

export const LT_MONTHS = [
  'Sausis', 'Vasaris', 'Kovas', 'Balandis', 'Gegužė',
  'Birželis', 'Liepa', 'Rugpjūtis', 'Rugsėjis', 'Spalis', 'Lapkritis', 'Gruodis',
]

export const LT_DAYS = [
  'sekmadienis', 'pirmadienis', 'antradienis',
  'trečiadienis', 'ketvirtadienis', 'penktadienis', 'šeštadienis',
]

export function formatDate(d: Date): string {
  return `${d.getDate()} ${LT_MONTHS[d.getMonth()]} ${d.getFullYear()} (${LT_DAYS[d.getDay()]})`
}
