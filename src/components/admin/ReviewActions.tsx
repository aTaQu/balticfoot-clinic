'use client'

import { useEffect, useState } from 'react'
import { useAuth, useDocumentInfo, useFormFields } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import {
  REVIEW_REMOVAL_REASONS,
  REVIEW_RESTORE_WINDOW_DAYS,
  isWithinRestoreWindow,
  mayModerateReview,
} from '@/lib/reviewRules'

/**
 * Pašalinti / Grąžinti under the review form (R4 #49; decisions #40). Same
 * pattern as `BookingActions`: a `ui` field calling the admin action routes.
 *
 * This component only HIDES what the server would refuse — the moderation module
 * (`src/lib/reviewModeration.ts`) is the authority for every rule shown here
 * (grounds, self-exclusion, 30-day window).
 */

const WITHDRAWAL = 'author_withdrawal'

const box = {
  padding: '1.5rem 0',
  borderTop: '1px solid var(--theme-elevation-150)',
  marginTop: '1rem',
} as const
const control = {
  width: '100%',
  maxWidth: '400px',
  padding: '0.4rem 0.75rem',
  border: '1px solid var(--theme-elevation-300)',
  borderRadius: '4px',
} as const
const label = { display: 'block', marginBottom: '0.5rem', fontWeight: 500 } as const
const hint = { color: 'var(--theme-elevation-500)', fontSize: '0.85rem', margin: '0.25rem 0 0' } as const

function button(background: string, enabled: boolean) {
  return {
    display: 'block',
    padding: '0.5rem 1.25rem',
    background,
    color: '#fff',
    border: 'none',
    borderRadius: '4px',
    cursor: enabled ? 'pointer' : 'not-allowed',
    fontWeight: 500,
    opacity: enabled ? 1 : 0.5,
  } as const
}

const relId = (v: unknown): string | number | null =>
  v == null || v === ''
    ? null
    : typeof v === 'object'
      ? ((v as { id?: string | number }).id ?? null)
      : (v as string | number)

export function ReviewActionsAfterFields() {
  const { id } = useDocumentInfo()
  const { user } = useAuth()
  const router = useRouter()
  const status = useFormFields(([fields]) => fields?.status?.value as string | undefined)
  const removedAt = useFormFields(([fields]) => fields?.removedAt?.value as string | undefined)
  const practitioner = useFormFields(([fields]) => relId(fields?.practitioner?.value))

  // `undefined` = still loading the Specialistas' linked login.
  const [practitionerUserId, setPractitionerUserId] = useState<string | number | null | undefined>(undefined)
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (practitioner == null) {
      setPractitionerUserId(null)
      return
    }
    const controller = new AbortController()
    fetch(`/api/practitioners/${practitioner}?depth=0`, { credentials: 'include', signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((doc: { user?: unknown }) => setPractitionerUserId(relId(doc.user)))
      .catch((err: unknown) => {
        if ((err as Error)?.name !== 'AbortError') setPractitionerUserId(null)
      })
    return () => controller.abort()
  }, [practitioner])

  if (!id || !status || !user) return null
  if (status !== 'published' && status !== 'removed') return null
  if (practitionerUserId === undefined) return null

  if (
    !mayModerateReview({
      role: (user as { role?: string }).role,
      userId: user.id,
      practitionerUserId,
    })
  ) {
    // Self-exclusion (#40): no actions on reviews about your own Specialistas.
    return null
  }

  async function callAction(action: 'remove' | 'restore', removal = { reason, note }) {
    if (
      action === 'remove' &&
      removal.reason === WITHDRAWAL &&
      !window.confirm('Atsiliepimas bus ištrintas negrįžtamai. Tęsti?')
    ) {
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/reviews/${id}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: action === 'remove' ? JSON.stringify(removal) : undefined,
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

  const canRestore = status === 'removed' && isWithinRestoreWindow(removedAt)

  return (
    <div style={box}>
      <h4 style={{ marginBottom: '1rem', fontWeight: 600 }}>Veiksmai</h4>

      {error && <p style={{ color: 'var(--theme-error-500)', marginBottom: '1rem' }}>{error}</p>}

      {status === 'published' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label htmlFor="review-removal-reason" style={label}>
              Pašalinimo pagrindas
            </label>
            <select
              id="review-removal-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              style={control}
            >
              <option value="">— Pasirinkite pagrindą —</option>
              {REVIEW_REMOVAL_REASONS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
            <p style={hint}>Neigiamas atsiliepimas nėra pagrindas jį pašalinti.</p>
            {reason === WITHDRAWAL && (
              <p style={{ ...hint, color: 'var(--theme-error-500)' }}>
                Autoriaus atšaukimas atsiliepimą ištrina iš karto ir negrįžtamai — grąžinti nebus
                galima. Pastaba nesaugoma.
              </p>
            )}
          </div>

          {reason !== WITHDRAWAL && (
          <div>
            <label htmlFor="review-removal-note" style={label}>
              Pastaba (neprivaloma)
            </label>
            <textarea
              id="review-removal-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              style={control}
            />
            <p style={hint}>Nerašykite sveikatos duomenų ar kitos asmeninės informacijos.</p>
          </div>
          )}

          <button
            type="button"
            disabled={loading || !reason}
            onClick={() => callAction('remove')}
            style={button('var(--theme-error-500)', !loading && Boolean(reason))}
          >
            {loading ? 'Apdorojama…' : reason === WITHDRAWAL ? 'Ištrinti' : 'Pašalinti'}
          </button>
        </div>
      )}

      {status === 'removed' &&
        (canRestore ? (
          <div>
            <button
              type="button"
              disabled={loading}
              onClick={() => callAction('restore')}
              style={button('var(--theme-success-500)', !loading)}
            >
              {loading ? 'Apdorojama…' : 'Grąžinti'}
            </button>
            <p style={hint}>
              Pašalintą atsiliepimą galima grąžinti {REVIEW_RESTORE_WINDOW_DAYS} d. Vėliau jo turinys
              ištrinamas.
            </p>
          </div>
        ) : (
          <p style={hint}>Grąžinimo laikotarpis ({REVIEW_RESTORE_WINDOW_DAYS} d.) baigėsi.</p>
        ))}

      {status === 'removed' && (
        // An emailed withdrawal request can concern a review that is already
        // hidden: Autoriaus atšaukimas erases it now instead of after 30 days.
        <div style={{ marginTop: '1.5rem' }}>
          <button
            type="button"
            disabled={loading}
            onClick={() => callAction('remove', { reason: WITHDRAWAL, note: '' })}
            style={button('var(--theme-error-500)', !loading)}
          >
            {loading ? 'Apdorojama…' : 'Ištrinti dabar (autoriaus atšaukimas)'}
          </button>
          <p style={hint}>
            Autorius paprašė ištrinti atsiliepimą. Turinys ištrinamas iš karto ir negrįžtamai.
          </p>
        </div>
      )}
    </div>
  )
}
