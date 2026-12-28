import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { resolveProfile } from '@/lib/profile'
import { findBookingByToken, resolveServiceName } from '@/lib/patientBookingReply'
import { formatDateLT } from '@/lib/format'
import { SmsActionButtons } from '@/components/SmsActionButtons'

export const dynamic = 'force-dynamic'

// The token is in the address: keep it out of search results and referrers.
export const metadata = { robots: { index: false }, referrer: 'no-referrer' as const }

/**
 * Tokenised patient confirm/cancel page (SMS phase, Vilnius). Reached from the
 * link in the reminder SMS. Shows the visit and offers Patvirtinti / Atšaukti
 * (Option A — the link is the only affordance). Vilnius-only — 404 on Šiauliai.
 */
export default async function SmsActionPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const profile = resolveProfile()
  if (!profile.sms) notFound()

  const { token } = await params
  const payload = await getPayload({ config: configPromise })
  const booking = await findBookingByToken(payload, token)
  if (!booking) notFound()

  const serviceName = resolveServiceName(booking)
  const settings = await payload.findGlobal({ slug: 'clinic-settings' })

  return (
    <main className="container" style={{ maxWidth: 640, padding: '4rem 2rem' }}>
      <p className="section-label">{profile.site.clinicName}</p>
      <h1
        style={{
          fontFamily: 'var(--font-cormorant), serif',
          fontSize: '2.25rem',
          color: 'var(--soil)',
          margin: '0 0 1.5rem',
        }}
      >
        Jūsų vizitas
      </h1>

      <div
        style={{
          background: 'var(--cream)',
          border: '1px solid rgba(107, 94, 82, 0.18)',
          borderRadius: 8,
          padding: '1.5rem',
          margin: '0 0 2rem',
          lineHeight: 1.8,
          color: 'var(--stone)',
        }}
      >
        {serviceName && (
          <div>
            <strong>Paslauga:</strong> {serviceName}
          </div>
        )}
        <div>
          <strong>Data:</strong> {formatDateLT(booking.date)}
        </div>
        <div>
          <strong>Laikas:</strong> {booking.timeSlot}
        </div>
      </div>

      <p style={{ color: 'var(--stone)', lineHeight: 1.6, margin: '0 0 1.5rem' }}>
        Patvirtinkite, kad atvyksite, arba atšaukite vizitą:
      </p>

      <SmsActionButtons token={token} initialStatus={booking.status} />

      <p
        style={{
          marginTop: '2.5rem',
          fontSize: '0.95rem',
          color: 'var(--sage)',
          lineHeight: 1.6,
        }}
      >
        Turite klausimų? Skambinkite: {settings.phone}
      </p>
    </main>
  )
}
