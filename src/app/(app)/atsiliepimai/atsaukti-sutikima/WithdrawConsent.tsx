'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import styles from './WithdrawConsent.module.css'

type State =
  | { step: 'loading' }
  | { step: 'confirm'; token: string }
  | { step: 'submitting'; token: string }
  | { step: 'done' }
  | { step: 'invalid' }
  | { step: 'error'; token: string }

/**
 * The withdrawal page's interactive part (R5 #50). Reads the token from the URL
 * fragment, shows what withdrawing does and a confirm button, and only on that
 * click POSTs to `/api/reviews/withdraw`. The fragment is cleared from the
 * address bar once read, so the token doesn't linger in history or screenshots.
 */
export default function WithdrawConsent({ clinicEmail }: { clinicEmail: string }) {
  const [state, setState] = useState<State>({ step: 'loading' })
  // Read the fragment once: StrictMode re-runs effects in dev, and the second
  // run would otherwise see the already-cleared hash and show "invalid".
  const read = useRef(false)

  useEffect(() => {
    if (read.current) return
    read.current = true
    const token = window.location.hash.slice(1).trim()
    if (token) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
      setState({ step: 'confirm', token })
    } else {
      setState({ step: 'invalid' })
    }
  }, [])

  async function confirm(token: string) {
    setState({ step: 'submitting', token })
    try {
      const res = await fetch('/api/reviews/withdraw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      })
      if (res.ok) setState({ step: 'done' })
      else if (res.status === 404) setState({ step: 'invalid' })
      else setState({ step: 'error', token })
    } catch {
      setState({ step: 'error', token })
    }
  }

  const contact = (
    <a href={`mailto:${clinicEmail}`} className={styles.link}>
      {clinicEmail}
    </a>
  )

  if (state.step === 'loading') {
    return <h1 className={styles.title}>Sutikimo atšaukimas</h1>
  }

  if (state.step === 'done') {
    return (
      <div className={styles.result} aria-live="polite">
        <h1 className={styles.title}>Atsiliepimas ištrintas</h1>
        <p className={styles.text}>
          Jūsų sutikimas atšauktas. Atsiliepimas pašalintas iš svetainės, o jūsų vardas, pavardė,
          el. pašto adresas ir atsiliepimo tekstas ištrinti.
        </p>
        <Link href="/" className="btn btn-primary">
          Į pradžią
        </Link>
      </div>
    )
  }

  if (state.step === 'invalid') {
    return (
      <div className={styles.result} aria-live="polite">
        <h1 className={styles.title}>Nuoroda nebegalioja</h1>
        <p className={styles.text}>
          Ši nuoroda netinkama arba atsiliepimas jau ištrintas. Jei norite, kad pašalintume jūsų
          atsiliepimą, parašykite mums: {contact}
        </p>
        <Link href="/" className="btn btn-primary">
          Į pradžią
        </Link>
      </div>
    )
  }

  const submitting = state.step === 'submitting'
  return (
    <div className={styles.result}>
      <h1 className={styles.title}>Atšaukti sutikimą</h1>
      <p className={styles.text}>
        Patvirtinus, jūsų atsiliepimas bus iš karto pašalintas iš svetainės, o jūsų vardas,
        pavardė, el. pašto adresas ir atsiliepimo tekstas ištrinti. Šio veiksmo atšaukti negalima.
      </p>
      {state.step === 'error' && (
        <p className={styles.error} role="alert">
          Įvyko klaida. Bandykite dar kartą arba parašykite mums: {contact}
        </p>
      )}
      <button
        type="button"
        className="btn btn-primary"
        disabled={submitting}
        onClick={() => confirm(state.token)}
      >
        {submitting ? 'Trinama…' : 'Atšaukti sutikimą ir ištrinti atsiliepimą'}
      </button>
    </div>
  )
}
