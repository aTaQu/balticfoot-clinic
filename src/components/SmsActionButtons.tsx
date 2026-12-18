'use client'

import { useState } from 'react'

type Phase = 'idle' | 'sending' | 'done' | 'error'

/**
 * Patvirtinti / Atšaukti buttons for the tokenised confirm/cancel page (SMS
 * phase, Vilnius). POSTs the token + action to /api/sms/action, which runs
 * `applyPatientReply` (Option A — the link is the only affordance).
 */
export function SmsActionButtons({
  token,
  initialStatus,
}: {
  token: string
  initialStatus: string
}) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [outcome, setOutcome] = useState<string | null>(null)

  // Already resolved (cancelled/rejected) → nothing to do.
  if (initialStatus === 'cancelled') {
    return <p style={msgStyle}>Šis vizitas jau atšauktas.</p>
  }
  if (initialStatus === 'rejected') {
    return <p style={msgStyle}>Ši rezervacija nebegalioja.</p>
  }

  async function act(action: 'confirm' | 'cancel') {
    setPhase('sending')
    try {
      const res = await fetch('/api/sms/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, action }),
      })
      if (!res.ok) throw new Error(String(res.status))
      const data: { outcome?: string } = await res.json()
      setOutcome(data.outcome ?? 'noop')
      setPhase('done')
    } catch {
      setPhase('error')
    }
  }

  if (phase === 'done') {
    const text =
      outcome === 'cancelled'
        ? 'Jūsų vizitas atšauktas. Ačiū, kad pranešėte.'
        : outcome === 'acknowledged'
          ? 'Ačiū! Jūsų vizitas patvirtintas. Lauksime jūsų.'
          : 'Veiksmas nebegalimas — susisiekite su klinika telefonu.'
    return <p style={msgStyle}>{text}</p>
  }

  if (phase === 'error') {
    return (
      <div>
        <p style={msgStyle}>
          Įvyko klaida. Bandykite dar kartą arba susisiekite su klinika telefonu.
        </p>
        <button className="btn btn-ghost" onClick={() => setPhase('idle')}>
          Bandyti dar kartą
        </button>
      </div>
    )
  }

  const disabled = phase === 'sending'
  return (
    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
      <button
        className="btn btn-primary"
        onClick={() => act('confirm')}
        disabled={disabled}
      >
        Patvirtinti
      </button>
      <button
        className="btn btn-ghost"
        onClick={() => act('cancel')}
        disabled={disabled}
      >
        Atšaukti
      </button>
    </div>
  )
}

const msgStyle: React.CSSProperties = {
  fontSize: '1.125rem',
  color: 'var(--stone)',
  lineHeight: 1.6,
}
