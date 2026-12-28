'use client'

import { useState, type CSSProperties } from 'react'
import { useDocumentInfo, useFormFields, useFormModified } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { formatDateLT } from '@/lib/format'
import {
  REFUND_DAYS,
  formatEuros,
  owesRefund,
  payRefusal,
  redeemRefusal,
  refundRefusal,
  vilniusDay,
  withdrawalRefusal,
} from '@/lib/giftVoucherRules'

/**
 * Coupon buttons under the gift voucher form (spec #61). Same pattern as
 * `BookingActions`: a `ui` field calling the admin action routes. It only hides
 * what the server would refuse; `src/lib/giftVouchers.ts` is the authority.
 */
export function GiftVoucherActions() {
  const { id } = useDocumentInfo()
  const router = useRouter()
  // The routes act on the saved coupon, and refreshing drops unsaved edits.
  const modified = useFormModified()
  const status = useFormFields(([fields]) => fields?.status?.value as string | undefined)
  const amount = useFormFields(([fields]) => fields?.amount?.value as number | undefined)
  const validUntil = useFormFields(([fields]) => fields?.validUntil?.value as string | undefined)
  const recipientName = useFormFields(([fields]) => fields?.recipientName?.value as string | undefined)
  const buyerEmail = useFormFields(([fields]) => fields?.buyerEmail?.value as string | undefined)
  const couponSentAt = useFormFields(([fields]) => fields?.couponSentAt?.value as string | undefined)
  const paymentMethod = useFormFields(([fields]) => fields?.paymentMethod?.value as string | undefined)
  const refundDueAt = useFormFields(([fields]) => fields?.refundDueAt?.value as string | undefined)
  const refundedAt = useFormFields(([fields]) => fields?.refundedAt?.value as string | undefined)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  if (!id || !status) return null

  const base = `/api/admin/gift-vouchers/${id}`
  const canPay = payRefusal({ status, validUntil, recipientName }) === null
  const refusal = redeemRefusal({ status, validUntil })
  const usable = refusal === null
  const canWithdraw = withdrawalRefusal({ status }) === null
  const refundOwed = refundRefusal({ status, refundDueAt, refundedAt }) === null
  const euros = formatEuros(amount ?? 0)
  const refundWay =
    paymentMethod === 'transfer' ? 'į sąskaitą, iš kurios buvo sumokėta' : 'tokiu pačiu būdu, kokiu buvo sumokėta'
  const disabled = loading || modified

  const withdrawQuestion = [
    'Ar pirkėjas prašo atsisakyti sutarties? Atšaukti nebus galima.',
    owesRefund(status)
      ? `Reikės grąžinti ${euros} per ${REFUND_DAYS} dienų nuo pirkėjo prašymo. Jei jis parašė anksčiau nei šiandien, skaičiuokite nuo tos dienos.`
      : 'Kuponas neapmokėtas, todėl grąžinti nieko nereikės.',
  ].join('\n\n')

  async function act(action: 'paid' | 'resend' | 'redeem' | 'withdraw' | 'refunded', question?: string) {
    if (question && !window.confirm(question)) return
    setLoading(true)
    setError(null)
    setNotice(null)
    try {
      const res = await fetch(`${base}/${action}`, { method: 'POST', credentials: 'include' })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error ?? 'Klaida')
        return
      }
      if (json.coupon === 'sent') setNotice(`Kuponas išsiųstas adresu ${buyerEmail}.`)
      if (json.coupon === 'failed') setError('Laiško išsiųsti nepavyko. Bandykite dar kartą arba atsisiųskite PDF.')
      const acknowledged = json.receipt?.email
      if (acknowledged === 'sent') setNotice(`Atsisakymas užregistruotas. Patvirtinimas išsiųstas adresu ${buyerEmail}.`)
      if (acknowledged === 'failed') setError('Atsisakymas užregistruotas, bet laiško pirkėjui išsiųsti nepavyko. Parašykite jam patys.')
      if (acknowledged === 'no_email') setNotice('Atsisakymas užregistruotas. Pirkėjo el. pašto nėra, todėl laiškas nesiųstas.')
      router.refresh()
    } catch {
      setError('Serverio klaida')
    } finally {
      setLoading(false)
    }
  }

  const button = (kind: 'primary' | 'plain'): CSSProperties => ({
    padding: '0.5rem 1.25rem',
    background: kind === 'primary' ? 'var(--theme-success-500)' : 'transparent',
    color: kind === 'primary' ? '#fff' : 'var(--theme-text)',
    border: kind === 'primary' ? '1px solid transparent' : '1px solid var(--theme-elevation-400)',
    borderRadius: '4px',
    cursor: disabled ? 'not-allowed' : 'pointer',
    font: 'inherit',
    fontWeight: 500,
    textDecoration: 'none',
    opacity: disabled ? 0.5 : 1,
  })

  return (
    <div style={{ padding: '1.5rem 0', borderTop: '1px solid var(--theme-elevation-150)', marginTop: '1rem' }}>
      <h4 style={{ marginBottom: '1rem', fontWeight: 600 }}>Veiksmai</h4>
      {error && (
        <p role="alert" style={{ color: 'var(--theme-error-500)', marginBottom: '1rem' }}>
          {error}
        </p>
      )}
      {notice && (
        <p role="status" style={{ marginBottom: '1rem' }}>
          {notice}
        </p>
      )}
      {usable && buyerEmail && !couponSentAt && !error && !notice && (
        <p style={{ color: 'var(--theme-error-500)', marginBottom: '1rem' }}>
          Kuponas pirkėjui dar neišsiųstas.
        </p>
      )}
      {!usable && <p style={{ color: 'var(--theme-elevation-500)', margin: '0 0 1rem' }}>{refusal}</p>}
      {refundOwed && refundDueAt && (
        <p style={{ marginBottom: '1rem', fontWeight: 600 }}>
          Grąžinkite {euros} iki {formatDateLT(vilniusDay(refundDueAt))} {refundWay}.
        </p>
      )}
      {modified && (canPay || usable || canWithdraw || refundOwed) && (
        <p style={{ color: 'var(--theme-elevation-500)', marginBottom: '1rem' }}>
          Pirmiausia išsaugokite pakeitimus.
        </p>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
        {canPay && (
          <button
            type="button"
            disabled={disabled}
            onClick={() =>
              act('paid', `Ar gavote ${amount ?? '—'} € pavedimą? Kuponas įsigalios ir bus išsiųstas pirkėjui. Atšaukti nebus galima.`)
            }
            style={button('primary')}
          >
            {loading ? 'Apdorojama…' : 'Pažymėti apmokėtu'}
          </button>
        )}
        {usable && (
          <>
            <button
              type="button"
              disabled={disabled}
              onClick={() =>
                act('redeem', `Patikrinkite gavėjo vardą: ${recipientName ?? '—'}. Pažymėti kuponą panaudotu? Atšaukti nebus galima.`)
              }
              style={button('primary')}
            >
              {loading ? 'Apdorojama…' : 'Panaudoti'}
            </button>
            {buyerEmail && (
              <button type="button" disabled={disabled} onClick={() => act('resend')} style={button('plain')}>
                {couponSentAt ? 'Siųsti kuponą dar kartą' : 'Siųsti kuponą'}
              </button>
            )}
            {/* The PDF prints the saved amount and recipient, so it waits for unsaved changes too. */}
            {modified ? (
              <button type="button" disabled style={button('plain')}>
                Atsisiųsti PDF
              </button>
            ) : (
              <a href={`${base}/pdf`} download style={{ ...button('plain'), cursor: 'pointer', opacity: 1 }}>
                Atsisiųsti PDF
              </a>
            )}
          </>
        )}
        {refundOwed && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => act('refunded', `Ar jau grąžinote ${euros} pirkėjui? Atšaukti nebus galima.`)}
            style={button('primary')}
          >
            {loading ? 'Apdorojama…' : 'Pažymėti grąžintu'}
          </button>
        )}
        {canWithdraw && (
          <button type="button" disabled={disabled} onClick={() => act('withdraw', withdrawQuestion)} style={button('plain')}>
            Atsisakyti pirkėjo prašymu
          </button>
        )}
      </div>
    </div>
  )
}
