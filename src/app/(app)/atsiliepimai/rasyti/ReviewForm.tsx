'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import {
  REVIEW_CONSENT_TEXTS,
  REVIEW_TEXT_MAX,
  REVIEW_TEXT_MIN,
  validateReviewInput,
  type ReviewField,
  type ReviewFieldErrors,
} from '@/lib/reviewRules'
import styles from './ReviewForm.module.css'

export interface ReviewFormPractitioner {
  id: number
  name: string
}

interface Props {
  practitioners: ReviewFormPractitioner[]
  preselectedId: number | null
}

interface FormState {
  practitioner: string
  firstName: string
  surname: string
  email: string
  text: string
  consentPublish: boolean
  consentDeclaration: boolean
  website: string // honeypot
}

/** Where the "Kaip tvarkome atsiliepimus" disclosure lives (R3) and the privacy section (R7). */
const RULES_HREF = '/atsiliepimai#kaip-tvarkome'
const PRIVACY_HREF = '/privatumo-politika/#atsiliepimai'

/**
 * Review form (spec #43, ticket R2 #47). Validates with the same pure rules the
 * server applies, so a patient sees Lithuanian errors before submitting; the
 * server stays the authority (its field errors are shown the same way).
 */
export default function ReviewForm({ practitioners, preselectedId }: Props) {
  const [form, setForm] = useState<FormState>({
    practitioner: preselectedId != null ? String(preselectedId) : '',
    firstName: '',
    surname: '',
    email: '',
    text: '',
    // Consent must be a deliberate act — both boxes start unticked (#41).
    consentPublish: false,
    consentDeclaration: false,
    website: '',
  })
  const [errors, setErrors] = useState<ReviewFieldErrors>({})
  const [apiError, setApiError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submittedFor, setSubmittedFor] = useState<string | null>(null)

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }))
    if (key in errors) setErrors((e) => ({ ...e, [key]: undefined }))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setApiError(null)

    const input = { ...form, practitioner: form.practitioner || null }
    // A filled honeypot skips client checks: let the server drop it quietly.
    if (!form.website) {
      const check = validateReviewInput(input)
      if (!check.ok) {
        setErrors(check.errors)
        return
      }
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      if (res.ok) {
        setSubmittedFor(form.practitioner)
        return
      }
      const data = (await res.json().catch(() => ({}))) as {
        error?: string
        fieldErrors?: ReviewFieldErrors
      }
      if (data.fieldErrors) setErrors(data.fieldErrors)
      setApiError(data.error ?? 'Įvyko klaida. Bandykite dar kartą.')
    } catch {
      setApiError('Nepavyko išsiųsti. Patikrinkite interneto ryšį ir bandykite dar kartą.')
    } finally {
      setSubmitting(false)
    }
  }

  if (submittedFor !== null) {
    return (
      <div className={styles.success} aria-live="polite">
        <h2>Ačiū už atsiliepimą!</h2>
        <p>Jūsų atsiliepimas paskelbtas.</p>
        <Link href={`/atsiliepimai#specialistas-${submittedFor}`} className="btn btn-primary">
          Grįžti į atsiliepimus
        </Link>
      </div>
    )
  }

  if (practitioners.length === 0) {
    return <p className={styles.intro}>Šiuo metu atsiliepimų rašyti negalima.</p>
  }

  const textLength = [...form.text.trim()].length
  const fieldError = (field: ReviewField) =>
    errors[field] ? (
      <span className={styles.error} id={`r-${field}-error`} role="alert">
        {errors[field]}
      </span>
    ) : null
  const invalid = (field: ReviewField) => ({
    'aria-invalid': Boolean(errors[field]),
    'aria-describedby': errors[field] ? `r-${field}-error` : undefined,
    className: errors[field] ? styles.inputError : undefined,
  })

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <p className={styles.intro}>
        Atsiliepimas paskelbiamas iš karto. Viešai rodomas tik jūsų vardas ir pavardės pirmoji
        raidė, pvz., „Rūta M.“. Pavardė ir el. paštas neskelbiami.
      </p>

      <div className={styles.group}>
        <label htmlFor="r-practitioner">Specialistė *</label>
        <select
          id="r-practitioner"
          value={form.practitioner}
          onChange={(e) => set('practitioner', e.target.value)}
          {...invalid('practitioner')}
        >
          <option value="">Pasirinkite specialistę</option>
          {practitioners.map((p) => (
            <option key={p.id} value={String(p.id)}>
              {p.name}
            </option>
          ))}
        </select>
        {fieldError('practitioner')}
      </div>

      <div className={styles.row}>
        <div className={styles.group}>
          <label htmlFor="r-firstName">Vardas *</label>
          <input
            id="r-firstName"
            type="text"
            autoComplete="given-name"
            value={form.firstName}
            onChange={(e) => set('firstName', e.target.value)}
            {...invalid('firstName')}
          />
          {fieldError('firstName')}
        </div>
        <div className={styles.group}>
          <label htmlFor="r-surname">Pavardė * <span className={styles.hint}>(neskelbiama)</span></label>
          <input
            id="r-surname"
            type="text"
            autoComplete="family-name"
            value={form.surname}
            onChange={(e) => set('surname', e.target.value)}
            {...invalid('surname')}
          />
          {fieldError('surname')}
        </div>
      </div>

      <div className={styles.group}>
        <label htmlFor="r-email">El. paštas * <span className={styles.hint}>(neskelbiamas)</span></label>
        <input
          id="r-email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={(e) => set('email', e.target.value)}
          {...invalid('email')}
        />
        {fieldError('email')}
      </div>

      <div className={styles.group}>
        <label htmlFor="r-text">Atsiliepimas *</label>
        <textarea
          id="r-text"
          rows={6}
          value={form.text}
          onChange={(e) => set('text', e.target.value)}
          {...invalid('text')}
        />
        <span className={styles.counter}>
          {textLength} / {REVIEW_TEXT_MAX} (mažiausiai {REVIEW_TEXT_MIN}) · be nuorodų
        </span>
        {fieldError('text')}
      </div>

      {/* Honeypot: invisible to people, filled in by naive bots. */}
      <div className={styles.honeypot} aria-hidden="true">
        <label htmlFor="r-website">Svetainė</label>
        <input
          id="r-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={form.website}
          onChange={(e) => set('website', e.target.value)}
        />
      </div>

      <div className={styles.consent}>
        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={form.consentPublish}
            onChange={(e) => set('consentPublish', e.target.checked)}
            aria-invalid={Boolean(errors.consentPublish)}
          />
          <span>{REVIEW_CONSENT_TEXTS.consentPublish}</span>
        </label>
        {fieldError('consentPublish')}

        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={form.consentDeclaration}
            onChange={(e) => set('consentDeclaration', e.target.checked)}
            aria-invalid={Boolean(errors.consentDeclaration)}
          />
          <span>{REVIEW_CONSENT_TEXTS.consentDeclaration}</span>
        </label>
        {fieldError('consentDeclaration')}

        <p className={styles.hint}>
          Prieš sutikdami perskaitykite{' '}
          <a href={RULES_HREF} target="_blank" rel="noopener">
            atsiliepimų taisykles
          </a>{' '}
          ir{' '}
          <a href={PRIVACY_HREF} target="_blank" rel="noopener">
            privatumo politiką
          </a>
          .
        </p>
      </div>

      {apiError && (
        <p className={styles.apiError} role="alert">
          {apiError}
        </p>
      )}

      <button type="submit" className={`btn btn-primary ${styles.submit}`} disabled={submitting}>
        {submitting ? 'Siunčiama…' : 'Paskelbti atsiliepimą'}
      </button>
    </form>
  )
}
