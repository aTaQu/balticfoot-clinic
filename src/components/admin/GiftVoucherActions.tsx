'use client'

import { useState } from 'react'
import { useDocumentInfo, useFormFields } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { redeemRefusal } from '@/lib/giftVoucherRules'

/**
 * Coupon buttons under the gift voucher form (spec #61). Same pattern as
 * `BookingActions`: a `ui` field calling the admin action routes. It only hides
 * what the server would refuse; `src/lib/giftVouchers.ts` is the authority.
 */
export function GiftVoucherActions() {
  const { id } = useDocumentInfo()
  const router = useRouter()
  const status = useFormFields(([fields]) => fields?.status?.value as string | undefined)
  const validUntil = useFormFields(([fields]) => fields?.validUntil?.value as string | undefined)
  const recipientName = useFormFields(([fields]) => fields?.recipientName?.value as string | undefined)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!id || !status) return null

  const refusal = redeemRefusal({ status, validUntil })

  async function redeem() {
    const question = `Patikrinkite gavėjo vardą: ${recipientName ?? '—'}. Pažymėti kuponą panaudotu? Atšaukti nebus galima.`
    if (!window.confirm(question)) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/gift-vouchers/${id}/redeem`, {
        method: 'POST',
        credentials: 'include',
      })
      const json = await res.json()
      if (!res.ok) setError(json.error ?? 'Klaida')
      else router.refresh()
    } catch {
      setError('Serverio klaida')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ padding: '1.5rem 0', borderTop: '1px solid var(--theme-elevation-150)', marginTop: '1rem' }}>
      <h4 style={{ marginBottom: '1rem', fontWeight: 600 }}>Veiksmai</h4>
      {error && (
        <p role="alert" style={{ color: 'var(--theme-error-500)', marginBottom: '1rem' }}>
          {error}
        </p>
      )}
      {refusal ? (
        <p style={{ color: 'var(--theme-elevation-500)', margin: 0 }}>{refusal}</p>
      ) : (
        <button
          type="button"
          disabled={loading}
          onClick={redeem}
          style={{
            padding: '0.5rem 1.25rem',
            background: 'var(--theme-success-500)',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            cursor: loading ? 'not-allowed' : 'pointer',
            fontWeight: 500,
            opacity: loading ? 0.5 : 1,
          }}
        >
          {loading ? 'Apdorojama…' : 'Panaudoti'}
        </button>
      )}
    </div>
  )
}
