'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { useField, useFormFields } from '@payloadcms/ui'
import { searchClients, type ClientRecord } from '@/lib/clients'
import { evaluateInlineCreate } from '@/lib/clientPicker'

/**
 * Custom find-or-create client picker on the manual booking form (ticket #24 / T8).
 *
 * This is the Field component of the Vilnius-only `bookings.client` relationship,
 * so it is absent under siauliai (the field is registered only under
 * `profile.clients`) and the Šiauliai manual form is unchanged by construction.
 *
 * Why custom: Payload's native relationship dropdown searches only the title
 * (name), so it cannot honour the directory's phone-as-dedup-key / diacritic
 * folding. This box feeds the directory rows + the typed query to the shared
 * pure matcher (`searchClients`) and reuses `matchClientForBooking` (via
 * `evaluateInlineCreate`) for the duplicate hint, so the staff picker and the
 * online find-or-create path agree on what "the same client" means.
 *
 * Behaviour:
 *  - Pick an existing client → sets the `client` relation AND auto-fills the
 *    editable patient snapshot (`patientName`/`patientPhone`/`patientEmail`),
 *    which staff may still edit before saving (the snapshot is frozen at save,
 *    never sourced live from the client afterwards).
 *  - Create inline from the entered patient details → creates a `clients` record
 *    and sets the relation to it.
 *  - Linking is OPTIONAL — a pure free-text walk-in with no client is still
 *    saveable (the relation simply stays null).
 *  - A non-blocking "possible duplicate" hint appears when the entered
 *    phone/email exactly matches an existing client; it never blocks create.
 */

const wrap: CSSProperties = {
  marginBottom: '1.25rem',
  padding: '1rem',
  border: '1px solid var(--theme-elevation-150)',
  borderRadius: '4px',
  background: 'var(--theme-elevation-50)',
}
const label: CSSProperties = {
  display: 'block',
  fontSize: '0.8rem',
  fontWeight: 600,
  color: 'var(--theme-elevation-700)',
  marginBottom: '0.5rem',
}
const input: CSSProperties = {
  width: '100%',
  padding: '0.5rem 0.75rem',
  border: '1px solid var(--theme-elevation-200)',
  borderRadius: '4px',
  background: 'var(--theme-input-bg)',
  color: 'var(--theme-elevation-800)',
}
const resultRow: CSSProperties = {
  display: 'flex',
  gap: '0.75rem',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '0.4rem 0.25rem',
  borderBottom: '1px solid var(--theme-elevation-100)',
}
const btn: CSSProperties = {
  padding: '0.3rem 0.7rem',
  border: '1px solid var(--theme-elevation-250)',
  borderRadius: '4px',
  background: 'var(--theme-elevation-100)',
  color: 'var(--theme-elevation-800)',
  cursor: 'pointer',
  fontSize: '0.8rem',
  whiteSpace: 'nowrap',
}
const muted: CSSProperties = { fontSize: '0.8rem', color: 'var(--theme-elevation-500)' }

interface SearchRow {
  id: number | string
  name: string
  phone: string | null
  email: string | null
}

export function ClientPicker() {
  // This component IS the Field for the `client` relationship — its value is the
  // linked client's id (or null/undefined when unlinked).
  const { value: clientValue, setValue: setClient } = useField<number | string | null>({
    path: 'client',
  })

  // The patient snapshot fields are the source for inline-create and the target
  // that a pick auto-fills. They remain editable; the snapshot is frozen at save.
  const { setValue: setPatientName } = useField<string>({ path: 'patientName' })
  const { setValue: setPatientPhone } = useField<string>({ path: 'patientPhone' })
  const { setValue: setPatientEmail } = useField<string>({ path: 'patientEmail' })

  const patientName = useFormFields(([fields]) => fields?.patientName?.value as string | undefined)
  const patientPhone = useFormFields(([fields]) => fields?.patientPhone?.value as string | undefined)
  const patientEmail = useFormFields(([fields]) => fields?.patientEmail?.value as string | undefined)

  const [directory, setDirectory] = useState<ClientRecord[]>([])
  const [query, setQuery] = useState('')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  // Load the directory once (bounded fetch via the admin search route, which is
  // auth'd + gated on profile.clients). The pure matcher runs in-memory from here
  // on — instant search, no per-keystroke round-trip.
  const loadDirectory = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch('/api/admin/clients/search?q=', {
        credentials: 'include',
        signal,
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = (await res.json()) as { results: SearchRow[] }
      setDirectory(
        data.results.map((r) => ({ id: r.id, name: r.name, phone: r.phone, email: r.email })),
      )
      setLoadError(null)
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return
      setLoadError(err instanceof Error ? err.message : 'Klaida')
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void loadDirectory(controller.signal)
    return () => controller.abort()
  }, [loadDirectory])

  const results = useMemo(() => {
    if (!query.trim()) return []
    return searchClients(query, directory).slice(0, 25)
  }, [query, directory])

  const linked = useMemo(() => {
    if (clientValue == null || clientValue === '') return null
    return directory.find((c) => String(c.id) === String(clientValue)) ?? null
  }, [clientValue, directory])

  const typed = useMemo(
    () => ({ name: patientName, phone: patientPhone, email: patientEmail }),
    [patientName, patientPhone, patientEmail],
  )
  const { canCreate, duplicate } = useMemo(
    () => evaluateInlineCreate(typed, directory),
    [typed, directory],
  )

  const pick = useCallback(
    (c: ClientRecord) => {
      setClient(c.id)
      setPatientName(c.name ?? '')
      setPatientPhone(c.phone ?? '')
      setPatientEmail(c.email ?? '')
      setQuery('')
      setCreateError(null)
    },
    [setClient, setPatientName, setPatientPhone, setPatientEmail],
  )

  const unlink = useCallback(() => {
    // Clears the relation only; the patient snapshot is left as entered.
    setClient(null)
  }, [setClient])

  const createInline = useCallback(async () => {
    if (!canCreate || creating) return
    setCreating(true)
    setCreateError(null)
    try {
      const res = await fetch('/api/clients', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: (patientName ?? '').trim(),
          phone: (patientPhone ?? '').trim() || undefined,
          email: (patientEmail ?? '').trim() || undefined,
        }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = (await res.json()) as { doc?: { id: number | string }; id?: number | string }
      const newId = data.doc?.id ?? data.id
      if (newId == null) throw new Error('Nepavyko sukurti')
      setClient(newId)
      await loadDirectory()
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Klaida')
    } finally {
      setCreating(false)
    }
  }, [
    canCreate,
    creating,
    patientName,
    patientPhone,
    patientEmail,
    setClient,
    loadDirectory,
  ])

  return (
    <div style={wrap}>
      <span style={label}>Pacientas (katalogas)</span>

      {linked ? (
        <div style={{ ...resultRow, borderBottom: 'none' }}>
          <span>
            <strong>{linked.name}</strong>{' '}
            <span style={muted}>{[linked.phone, linked.email].filter(Boolean).join(' · ')}</span>
          </span>
          <button type="button" style={btn} onClick={unlink}>
            Atsieti
          </button>
        </div>
      ) : clientValue != null && clientValue !== '' ? (
        <div style={{ ...resultRow, borderBottom: 'none' }}>
          <span style={muted}>Susietas pacientas #{String(clientValue)}</span>
          <button type="button" style={btn} onClick={unlink}>
            Atsieti
          </button>
        </div>
      ) : (
        <p style={{ ...muted, margin: '0 0 0.5rem' }}>
          Nesusieta. Galima išsaugoti be paciento įrašo arba susieti / sukurti žemiau.
        </p>
      )}

      <input
        style={input}
        type="search"
        placeholder="Ieškoti kataloge pagal vardą, telefoną ar el. paštą…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Ieškoti paciento kataloge"
      />

      {loadError && (
        <p style={{ color: 'var(--theme-error-500)', margin: '0.5rem 0 0' }}>
          Nepavyko įkelti katalogo: {loadError}
        </p>
      )}

      {query.trim() && (
        <ul style={{ listStyle: 'none', margin: '0.5rem 0 0', padding: 0, maxHeight: '240px', overflowY: 'auto' }}>
          {results.length === 0 && <li style={{ ...muted, padding: '0.4rem 0.25rem' }}>Nieko nerasta.</li>}
          {results.map((r) => (
            <li key={String(r.client.id)} style={resultRow}>
              <span>
                <strong>{r.client.name}</strong>{' '}
                <span style={muted}>
                  {[r.client.phone, r.client.email].filter(Boolean).join(' · ')}
                </span>
              </span>
              <button type="button" style={btn} onClick={() => pick(r.client)}>
                Pasirinkti
              </button>
            </li>
          ))}
        </ul>
      )}

      {duplicate && String(duplicate.id) !== String(clientValue ?? '') && (
        <div
          style={{
            padding: '0.6rem 0.85rem',
            margin: '0.75rem 0 0',
            background: 'var(--theme-warning-100, #fff4e5)',
            border: '1px solid var(--theme-warning-250, #f0b429)',
            borderRadius: '4px',
            color: 'var(--theme-warning-700, #8a5a00)',
            fontSize: '0.85rem',
            display: 'flex',
            gap: '0.75rem',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span>
            ⚠️ Galimas dublikatas: <strong>{duplicate.name}</strong>{' '}
            {[duplicate.phone, duplicate.email].filter(Boolean).join(' · ')}. Galima pasirinkti esamą
            arba vis tiek sukurti naują.
          </span>
          <button type="button" style={btn} onClick={() => pick(duplicate)}>
            Pasirinkti esamą
          </button>
        </div>
      )}

      <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
        <button
          type="button"
          style={{ ...btn, opacity: canCreate && !creating ? 1 : 0.5, cursor: canCreate && !creating ? 'pointer' : 'not-allowed' }}
          onClick={createInline}
          disabled={!canCreate || creating}
        >
          {creating ? 'Kuriama…' : 'Sukurti naują pacientą iš įvestų duomenų'}
        </button>
        {!canCreate && (
          <span style={muted}>Įveskite paciento vardą ir bent vieną kontaktą (telefoną ar el. paštą).</span>
        )}
      </div>

      {createError && (
        <p style={{ color: 'var(--theme-error-500)', margin: '0.5rem 0 0' }}>
          Nepavyko sukurti paciento: {createError}
        </p>
      )}
    </div>
  )
}
