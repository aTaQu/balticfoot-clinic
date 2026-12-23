'use client'

import { useState, type FormEvent } from 'react'
import { formatDateLT } from '@/lib/format'
import type { GiftVoucherOrder } from '@/lib/giftVoucherOrder'
import {
  COUPON_SENT_WITHIN,
  ONLINE_AMOUNT_MAX,
  ONLINE_AMOUNT_MIN,
  PAYMENT_DAYS,
  VOUCHER_TERMS_PATH,
  WITHDRAWAL_DAYS,
  formatEuros,
  formatIban,
  isOnlineAmount,
  parseAmount,
  validateVoucherOrder,
  withdrawalPath,
  type VoucherOrderErrors,
} from '@/lib/giftVoucherRules'
import form from '../atsiliepimai/rasyti/ReviewForm.module.css'
import styles from './OrderForm.module.css'

interface Props {
  amounts: number[]
  covers: string
  /** Already formatted: „2027 m. birželio 30 d.“ */
  validUntil: string
  clinicEmail: string
}

const OTHER = 'other'

/**
 * Gift voucher order form and confirmation (G3 #64). Validates with the same
 * pure rules the server applies; the server stays the authority. The payee and
 * IBAN are not on the page before an order: they arrive with its answer.
 */
export default function OrderForm({ amounts, covers, validUntil, clinicEmail }: Props) {
  const [choice, setChoice] = useState(amounts.length ? '' : OTHER)
  const [otherAmount, setOtherAmount] = useState('')
  const [fields, setFields] = useState({ buyerName: '', buyerEmail: '', recipientName: '', website: '' })
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [errors, setErrors] = useState<VoucherOrderErrors>({})
  const [apiError, setApiError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [order, setOrder] = useState<GiftVoucherOrder | null>(null)

  const clearError = (key: keyof VoucherOrderErrors) => setErrors((e) => ({ ...e, [key]: undefined }))

  function showErrors(found: VoucherOrderErrors) {
    setErrors(found)
    // The button is at the bottom: take the buyer to the first field to fix.
    const first = Object.keys(found)[0]
    if (first) document.getElementById(`k-${first}`)?.focus()
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setApiError(null)

    const input = { ...fields, amount: choice === OTHER ? otherAmount : choice, acceptTerms }
    const check = validateVoucherOrder(input)
    if (!check.ok) {
      showErrors(check.errors)
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/gift-voucher-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = (await res.json().catch(() => ({}))) as {
        order?: GiftVoucherOrder | null
        error?: string
        fieldErrors?: VoucherOrderErrors
      }
      if (res.ok && data.order) {
        setOrder(data.order)
        return
      }
      if (data.fieldErrors) showErrors(data.fieldErrors)
      // OK without an order: the hidden field was filled in, perhaps by a browser extension.
      setApiError(data.error ?? `Užsakymo priimti nepavyko. Parašykite mums: ${clinicEmail}`)
    } catch {
      setApiError('Nepavyko išsiųsti. Patikrinkite interneto ryšį ir bandykite dar kartą.')
    } finally {
      setSubmitting(false)
    }
  }

  if (order) return <Confirmation order={order} />

  const amount = parseAmount(choice === OTHER ? otherAmount : choice)

  const fieldError = (key: keyof VoucherOrderErrors) =>
    errors[key] ? (
      <span className={form.error} id={`k-${key}-error`} role="alert">
        {errors[key]}
      </span>
    ) : null

  const textField = (
    key: 'buyerName' | 'buyerEmail' | 'recipientName',
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <div className={form.group}>
      <label htmlFor={`k-${key}`}>{label} *</label>
      <input
        id={`k-${key}`}
        type="text"
        value={fields[key]}
        onChange={(e) => {
          setFields((f) => ({ ...f, [key]: e.target.value }))
          clearError(key)
        }}
        aria-required
        aria-invalid={Boolean(errors[key])}
        aria-describedby={errors[key] ? `k-${key}-error` : undefined}
        className={errors[key] ? form.inputError : undefined}
        {...props}
      />
      {fieldError(key)}
    </div>
  )

  return (
    <form className={form.form} onSubmit={handleSubmit} noValidate>
      <p className={form.intro}>
        Dovanų kuponas skirtas {covers}. Pasirinkite sumą, apmokėkite banko pavedimu, ir gavę
        apmokėjimą kuponą {COUPON_SENT_WITHIN} atsiųsime jums el. paštu.
      </p>

      <fieldset
        className={styles.amounts}
        id="k-amount"
        tabIndex={-1}
        aria-describedby={errors.amount ? 'k-amount-error' : undefined}
      >
        <legend>Kupono suma *</legend>
        <div className={styles.choices}>
          {[...amounts.map(String), OTHER].map((value) => (
            <label key={value} className={styles.choice}>
              <input
                type="radio"
                name="amount"
                value={value}
                checked={choice === value}
                onChange={() => {
                  setChoice(value)
                  clearError('amount')
                }}
              />
              <span>{value === OTHER ? 'Kita suma' : formatEuros(Number(value))}</span>
            </label>
          ))}
        </div>
        {choice === OTHER && (
          <div className={`${form.group} ${styles.other}`}>
            <label htmlFor="k-otherAmount">
              Suma eurais, nuo {ONLINE_AMOUNT_MIN} iki {ONLINE_AMOUNT_MAX}
            </label>
            <input
              id="k-otherAmount"
              type="text"
              inputMode="numeric"
              value={otherAmount}
              onChange={(e) => {
                setOtherAmount(e.target.value)
                clearError('amount')
              }}
              aria-invalid={Boolean(errors.amount)}
              className={errors.amount ? form.inputError : undefined}
            />
          </div>
        )}
        {fieldError('amount')}
      </fieldset>

      {textField('buyerName', 'Jūsų vardas', { autoComplete: 'given-name' })}
      {textField('buyerEmail', 'Jūsų el. paštas', { type: 'email', autoComplete: 'email' })}
      {textField('recipientName', 'Kam skiriamas kuponas (vardas ir pavardė)', { autoComplete: 'off' })}

      {/* Honeypot: invisible to people, filled in by naive bots. */}
      <div className={form.honeypot} aria-hidden="true">
        <label htmlFor="k-website">Svetainė</label>
        <input
          id="k-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={fields.website}
          onChange={(e) => setFields((f) => ({ ...f, website: e.target.value }))}
        />
      </div>

      <section className={styles.box} aria-label="Užsakymo suvestinė">
        <dl>
          <dt>Skirtas</dt>
          <dd>{covers}</dd>
          <dt>Suma</dt>
          <dd>{isOnlineAmount(amount) ? formatEuros(amount) : 'dar nepasirinkta'}</dd>
          <dt>Galioja iki</dt>
          <dd>{validUntil}</dd>
          <dt>Apmokėjimas</dt>
          <dd>banko pavedimu per {PAYMENT_DAYS} dienas</dd>
        </dl>
      </section>

      <div className={form.consent}>
        <label className={form.checkbox}>
          <input
            id="k-acceptTerms"
            type="checkbox"
            checked={acceptTerms}
            onChange={(e) => {
              setAcceptTerms(e.target.checked)
              clearError('acceptTerms')
            }}
            aria-required
            aria-invalid={Boolean(errors.acceptTerms)}
            aria-describedby={errors.acceptTerms ? 'k-acceptTerms-error' : undefined}
          />
          <span>
            Susipažinau su{' '}
            <a href={VOUCHER_TERMS_PATH} target="_blank" rel="noopener">
              dovanų kuponų taisyklėmis
            </a>
          </span>
        </label>
        {fieldError('acceptTerms')}
        <p className={form.hint}>
          Kaip naudojame duomenis, rašoma{' '}
          <a href="/privatumo-politika#dovanu-kuponai" target="_blank" rel="noopener">
            privatumo politikoje
          </a>
          .
        </p>
      </div>

      {apiError && (
        <p className={form.apiError} role="alert">
          {apiError}
        </p>
      )}

      <button type="submit" className={`btn btn-primary ${form.submit}`} disabled={submitting}>
        {submitting ? 'Siunčiama…' : 'Užsakyti su prievole sumokėti'}
      </button>
    </form>
  )
}

/** Everything needed to pay, in case the email doesn't arrive. */
function Confirmation({ order }: { order: GiftVoucherOrder }) {
  return (
    <div className={form.success}>
      {/* Focused on arrival: it scrolls into view and is read out. */}
      <h2 tabIndex={-1} ref={(el) => el?.focus()} className={styles.heading}>
        Ačiū už užsakymą!
      </h2>
      <p>
        Apmokėkite pavedimu iki <strong>{formatDateLT(order.paymentDueDate)}</strong> Gavus
        apmokėjimą, kuponą {COUPON_SENT_WITHIN} atsiųsime el. paštu.
      </p>
      <section className={styles.box} aria-label="Mokėjimo duomenys">
        <dl>
          <dt>Kupono numeris</dt>
          <dd>{order.number}</dd>
          <dt>Kam skiriamas</dt>
          <dd>{order.recipientName}</dd>
          <dt>Suma</dt>
          <dd>{formatEuros(order.amount)}</dd>
          <dt>Mokėjimo gavėja</dt>
          <dd>
            {order.payee} <CopyButton value={order.payee} what="mokėjimo gavėją" />
          </dd>
          <dt>Sąskaita</dt>
          <dd>
            {formatIban(order.iban)} <CopyButton value={order.iban} what="sąskaitą" />
          </dd>
          <dt>Mokėjimo paskirtis</dt>
          <dd>
            {order.reference} <CopyButton value={order.reference} what="mokėjimo paskirtį" />
          </dd>
        </dl>
      </section>
      <p>
        Šiuos duomenis ir taisykles siunčiame ir el. paštu {order.buyerEmail}. Jei laiško nerandate,
        patikrinkite šlamšto aplanką.
      </p>
      <p>
        Jei persigalvosite, sutarties galite atsisakyti per {WITHDRAWAL_DAYS} dienų:{' '}
        <a href={withdrawalPath(order.number)} className={styles.link}>
          Atsisakyti sutarties čia
        </a>
      </p>
    </div>
  )
}

function CopyButton({ value, what }: { value: string; what: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      className={styles.copy}
      aria-label={copied ? 'Nukopijuota' : `Kopijuoti ${what}`}
      onClick={() => {
        navigator.clipboard?.writeText(value).then(() => setCopied(true), () => undefined)
      }}
    >
      {copied ? 'Nukopijuota' : 'Kopijuoti'}
    </button>
  )
}
