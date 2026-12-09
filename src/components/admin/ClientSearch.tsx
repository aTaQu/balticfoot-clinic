'use client'

import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { MatchField, MatchStrength } from '@/lib/clients'

/**
 * Staff client-directory search box (#19), mounted above the native Pacientai
 * list. One query across name + phone + email at once; each hit annotated with
 * which field matched and how. Partial matching by default, with a fuzzy toggle
 * and an exact-only option. The matching itself runs server-side through the
 * shared pure matcher (`src/lib/clients.ts`) — this component is just the box
 * and the annotated result list, linking each hit to its edit page.
 */

interface Result {
  id: number | string
  name: string
  phone: string | null
  email: string | null
  field: MatchField | null
  strength: MatchStrength | null
}

const FIELD_LT: Record<MatchField, string> = {
  name: 'Vardas',
  phone: 'Telefonas',
  email: 'El. paštas',
}
const STRENGTH_LT: Record<MatchStrength, string> = {
  exact: 'tikslus',
  'starts-with': 'pradžia',
  contains: 'dalis',
  fuzzy: 'apytikslis',
}

const wrap: CSSProperties = {
  marginBottom: '1.5rem',
  padding: '1rem',
  border: '1px solid var(--theme-elevation-150)',
  borderRadius: '4px',
  background: 'var(--theme-elevation-50)',
}
const row: CSSProperties = { display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }
const input: CSSProperties = {
  flex: '1 1 260px',
  padding: '0.5rem 0.75rem',
  border: '1px solid var(--theme-elevation-200)',
  borderRadius: '4px',
  background: 'var(--theme-input-bg)',
  color: 'var(--theme-elevation-800)',
}
const chip: CSSProperties = {
  fontSize: '0.75rem',
  padding: '0.1rem 0.4rem',
  borderRadius: '3px',
  background: 'var(--theme-elevation-150)',
  color: 'var(--theme-elevation-600)',
  whiteSpace: 'nowrap',
}

export function ClientSearch() {
  const [q, setQ] = useState('')
  const [mode, setMode] = useState<'partial' | 'exact'>('partial')
  const [fuzzy, setFuzzy] = useState(false)
  const [results, setResults] = useState<Result[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current)
    const controller = new AbortController()
    debounce.current = setTimeout(() => {
      setLoading(true)
      const params = new URLSearchParams({ q, mode, fuzzy: String(fuzzy) })
      fetch(`/api/admin/clients/search?${params.toString()}`, {
        credentials: 'include',
        signal: controller.signal,
      })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          return res.json() as Promise<{ results: Result[] }>
        })
        .then((data) => {
          setResults(data.results)
          setError(null)
        })
        .catch((err: unknown) => {
          if (err instanceof Error && err.name === 'AbortError') return
          setError(err instanceof Error ? err.message : 'Klaida')
        })
        .finally(() => setLoading(false))
    }, 200)
    return () => {
      controller.abort()
      if (debounce.current) clearTimeout(debounce.current)
    }
  }, [q, mode, fuzzy])

  return (
    <div style={wrap}>
      <div style={row}>
        <input
          style={input}
          type="search"
          placeholder="Ieškoti pagal vardą, telefoną ar el. paštą…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Paieška kataloge"
        />
        <label style={{ fontSize: '0.85rem', color: 'var(--theme-elevation-700)' }}>
          <input
            type="checkbox"
            checked={mode === 'exact'}
            onChange={(e) => setMode(e.target.checked ? 'exact' : 'partial')}
          />{' '}
          Tik tikslus
        </label>
        <label style={{ fontSize: '0.85rem', color: 'var(--theme-elevation-700)' }}>
          <input type="checkbox" checked={fuzzy} onChange={(e) => setFuzzy(e.target.checked)} />{' '}
          Apytikslė (su klaidomis)
        </label>
      </div>

      {error && (
        <p style={{ color: 'var(--theme-error-500)', marginTop: '0.75rem' }}>Klaida: {error}</p>
      )}

      <p style={{ fontSize: '0.8rem', color: 'var(--theme-elevation-500)', margin: '0.75rem 0 0.25rem' }}>
        {loading ? 'Ieškoma…' : q.trim() ? `Rasta: ${results.length}` : `Visi pacientai (${results.length}), A→Ž`}
      </p>

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, maxHeight: '320px', overflowY: 'auto' }}>
        {results.map((r) => (
          <li
            key={String(r.id)}
            style={{
              display: 'flex',
              gap: '0.75rem',
              alignItems: 'center',
              padding: '0.4rem 0.25rem',
              borderBottom: '1px solid var(--theme-elevation-100)',
            }}
          >
            <a
              href={`/admin/collections/clients/${r.id}`}
              style={{ fontWeight: 600, color: 'var(--theme-text)', textDecoration: 'none' }}
            >
              {r.name}
            </a>
            <span style={{ fontSize: '0.8rem', color: 'var(--theme-elevation-500)' }}>
              {[r.phone, r.email].filter(Boolean).join(' · ')}
            </span>
            {r.field && r.strength && (
              <span style={chip}>
                {FIELD_LT[r.field]}: {STRENGTH_LT[r.strength]}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
