'use client'

import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react'
import { formatDateLT } from '@/lib/format'
import {
  REFUND_DAYS,
  VOUCHER_TERMS_PATH,
  WITHDRAWAL_DAYS,
  formatEuros,
  validateWithdrawal,
  type WithdrawalErrors,
  type WithdrawalInput,
} from '@/lib/giftVoucherRules'
import type { WithdrawalPreview, WithdrawalReceipt } from '@/lib/giftVoucherWithdrawal'
import form from '../../atsiliepimai/rasyti/ReviewForm.module.css'
import styles from '../OrderForm.module.css'

type Answer = {
  preview?: WithdrawalPreview | null
  receipt?: WithdrawalReceipt | null
  error?: string
  fieldErrors?: WithdrawalErrors
}

/**
 * Withdrawing in two steps (G5 #66): the details, then a summary whose button
 * carries it out. The button wording is the law's, so don't shorten it.
 */
export default function WithdrawalForm({ number, clinicEmail }: { number: string; clinicEmail: string }) {
  const [fields, setFields] = useState<WithdrawalInput & { website: string }>({
    name: '',
    number,
    email: '',
    website: '',
  })
  const [errors, setErrors] = useState<WithdrawalErrors>({})
  const [apiError, setApiError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [preview, setPreview] = useState<WithdrawalPreview | null>(null)
  const [receipt, setReceipt] = useState<WithdrawalReceipt | null>(null)

  function showErrors(found: WithdrawalErrors) {
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) document.getElementById(`a-${first}`)?.focus()
  }

  async function send(confirm: boolean) {
    setApiError(null)
    setSubmitting(true)
    try {
      const res = await fetch('/api/gift-voucher-withdrawals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, confirm }),
      })
      const data = (await res.json().catch(() => ({}))) as Answer
      if (res.ok && data.receipt) setReceipt(data.receipt)
      else if (res.ok && data.preview) setPreview(data.preview)
      else {
        if (data.fieldErrors) showErrors(data.fieldErrors)
        // OK without an answer: the hidden field was filled in, perhaps by a browser extension.
        setApiError(data.error ?? 'Atsisakymo priimti nepavyko.')
      }
    } catch {
      setApiError('Nepavyko išsiųsti. Patikrinkite interneto ryšį ir bandykite dar kartą.')
    } finally {
      setSubmitting(false)
    }
  }

  function check(e: FormEvent) {
    e.preventDefault()
    const result = validateWithdrawal(fields)
    if (result.ok) void send(false)
    else showErrors(result.errors)
  }

  const mail = (
    <a href={`mailto:${clinicEmail}`} className={styles.link}>
      {clinicEmail}
    </a>
  )
  const problem = apiError && (
    <p className={form.apiError} role="alert">
      {apiError} Jei reikia pagalbos, parašykite mums: {mail}
    </p>
  )

  if (receipt) return <Done receipt={receipt} buyerEmail={fields.email.trim()} mail={mail} />

  if (preview) {
    return (
      <div className={form.success}>
        <Heading>Patikrinkite ir patvirtinkite</Heading>
        <p>Atsisakote šio dovanų kupono pirkimo sutarties:</p>
        <section className={styles.box} aria-label="Atsisakymo suvestinė">
          <dl>
            <dt>Kupono numeris</dt>
            <dd>{preview.number}</dd>
            <dt>Suma</dt>
            <dd>{formatEuros(preview.amount)}</dd>
            <dt>Kam skirtas</dt>
            <dd>{preview.recipientName}</dd>
            <dt>Sutarties atsisako</dt>
            <dd>{fields.name.trim()}</dd>
            <dt>Patvirtinimą siųsime</dt>
            <dd>{fields.email.trim()}</dd>
          </dl>
        </section>
        <p>
          {preview.refund
            ? `Patvirtinus kuponas nebegalios, o visą sumą grąžinsime per ${REFUND_DAYS} dienų į sąskaitą, iš kurios buvo sumokėta.`
            : 'Patvirtinus užsakymas nebegalios. Kuponas dar neapmokėtas, todėl mokėti nieko nereikės.'}{' '}
          Šio veiksmo atšaukti negalima.
        </p>
        {problem}
        <div className={styles.actions}>
          <button type="button" className="btn btn-primary" disabled={submitting} onClick={() => send(true)}>
            {submitting ? 'Siunčiama…' : 'Patvirtinti sutarties atsisakymą'}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={submitting}
            onClick={() => {
              setPreview(null)
              setApiError(null)
            }}
          >
            Grįžti
          </button>
        </div>
      </div>
    )
  }

  const field = (
    key: keyof WithdrawalInput,
    label: string,
    props: InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <div className={form.group}>
      <label htmlFor={`a-${key}`}>{label} *</label>
      <input
        id={`a-${key}`}
        type="text"
        value={fields[key]}
        onChange={(e) => {
          setFields((f) => ({ ...f, [key]: e.target.value }))
          setErrors((x) => ({ ...x, [key]: undefined }))
        }}
        aria-required
        aria-invalid={Boolean(errors[key])}
        aria-describedby={errors[key] ? `a-${key}-error` : undefined}
        className={errors[key] ? form.inputError : undefined}
        {...props}
      />
      {errors[key] && (
        <span className={form.error} id={`a-${key}-error`} role="alert">
          {errors[key]}
        </span>
      )}
    </div>
  )

  return (
    <form className={form.form} onSubmit={check} noValidate>
      <p className={form.intro}>
        Dovanų kupono, užsakyto svetainėje, pirkimo sutarties galite atsisakyti per {WITHDRAWAL_DAYS}{' '}
        dienų nuo užsakymo, nenurodydami priežasties. Tai gali padaryti tik pirkėjas. Plačiau –{' '}
        <a href={VOUCHER_TERMS_PATH} className={styles.link}>
          dovanų kuponų taisyklėse
        </a>
        .
      </p>
      {field('name', 'Jūsų vardas ir pavardė', { autoComplete: 'name' })}
      {field('number', 'Kupono numeris', { autoComplete: 'off', placeholder: 'PD-2026-001' })}
      {field('email', 'El. paštas, kurį nurodėte užsakydami', { type: 'email', autoComplete: 'email' })}

      {/* Honeypot: invisible to people, filled in by naive bots. */}
      <div className={form.honeypot} aria-hidden="true">
        <label htmlFor="a-website">Svetainė</label>
        <input
          id="a-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={fields.website}
          onChange={(e) => setFields((f) => ({ ...f, website: e.target.value }))}
        />
      </div>

      {problem}
      <button type="submit" className={`btn btn-primary ${form.submit}`} disabled={submitting}>
        {submitting ? 'Tikrinama…' : 'Toliau'}
      </button>
      <p className={form.hint}>Kitame žingsnyje parodysime suvestinę. Atsisakysite tik ją patvirtinę.</p>
    </form>
  )
}

function Done({ receipt, buyerEmail, mail }: { receipt: WithdrawalReceipt; buyerEmail: string; mail: ReactNode }) {
  return (
    <div className={form.success}>
      <Heading>Sutarties atsisakymas gautas</Heading>
      <section className={styles.box} aria-label="Atsisakymo duomenys">
        <dl>
          <dt>Kupono numeris</dt>
          <dd>{receipt.number}</dd>
          <dt>Suma</dt>
          <dd>{formatEuros(receipt.amount)}</dd>
          <dt>Sutarties atsisako</dt>
          <dd>{receipt.name}</dd>
          <dt>Pateikta</dt>
          <dd>
            {formatDateLT(receipt.date)}, {receipt.time}
          </dd>
        </dl>
      </section>
      <p>
        {receipt.refundDueDate ? (
          <>
            Visą sumą grąžinsime į sąskaitą, iš kurios buvo sumokėta, ne vėliau kaip iki{' '}
            <strong>{formatDateLT(receipt.refundDueDate)}</strong>
          </>
        ) : (
          'Mokėti nieko nereikia. Jei pavedimą jau išsiuntėte, gautus pinigus grąžinsime.'
        )}
      </p>
      <p>
        {receipt.email === 'sent' ? (
          <>Patvirtinimą išsiuntėme el. paštu {buyerEmail}.</>
        ) : (
          <>
            Sutarties atsisakyta, bet patvirtinimo laiško išsiųsti nepavyko. Išsisaugokite šį puslapį
            arba parašykite mums: {mail}
          </>
        )}
      </p>
    </div>
  )
}

/** Focused on arrival: it scrolls into view and is read out. */
function Heading({ children }: { children: ReactNode }) {
  return (
    <h2 tabIndex={-1} ref={(el) => el?.focus()} className={styles.heading}>
      {children}
    </h2>
  )
}
