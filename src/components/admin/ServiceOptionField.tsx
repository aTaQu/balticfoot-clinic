'use client'

import { useEffect, useState } from 'react'
import { FieldLabel, useField, useFormFields } from '@payloadcms/ui'
import { DEFAULT_OPTIONS_QUESTION, serviceOptions, type ServiceOption } from '@/lib/serviceOptions'
import { formatPriceLabel } from '@/lib/servicePriceLabels'

/**
 * "Kiek nagų?" on the booking form in the admin: a dropdown of the chosen
 * service's options. Renders nothing for a service without options. The price
 * and the reserved minutes are filled in on the server when the booking is saved.
 */
export function ServiceOptionField({ path }: { path: string }) {
  const { value, setValue } = useField<string | null>({ path })
  const service = useFormFields(([fields]) => fields?.service?.value as string | number | undefined)
  const [loaded, setLoaded] = useState<{ service: string | number; options: ServiceOption[]; question: string } | null>(null)

  useEffect(() => {
    if (!service) return
    const controller = new AbortController()
    fetch(`/api/services/${service}?depth=0`, { credentials: 'include', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((doc) => {
        if (!doc) return
        setLoaded({
          service,
          options: serviceOptions(doc),
          question: doc.optionsQuestion || DEFAULT_OPTIONS_QUESTION,
        })
      })
      .catch(() => {}) // the booking can still be saved without a choice
    return () => controller.abort()
  }, [service])

  const current = loaded && loaded.service === service ? loaded : null
  if (!current || (current.options.length === 0 && !value)) return null

  // A label renamed or removed since the booking was made is still its choice.
  const isPast = Boolean(value) && !current.options.some((o) => o.label === value)

  return (
    <div className="field-type" style={{ marginBottom: '1.5rem' }}>
      <FieldLabel label={current.question} path={path} />
      <select
        id={`field-${path}`}
        value={value ?? ''}
        onChange={(e) => setValue(e.target.value || null)}
        style={{
          width: '100%',
          padding: '0.6rem 0.75rem',
          border: '1px solid var(--theme-elevation-200)',
          borderRadius: '4px',
          background: 'var(--theme-input-bg)',
          color: 'var(--theme-elevation-800)',
        }}
      >
        <option value="">— Nepasirinkta —</option>
        {isPast && <option value={value!}>{value}</option>}
        {current.options.map((o) => {
          const price = formatPriceLabel(o)
          return (
            <option key={o.label} value={o.label}>
              {`${o.label} · ${price.amount}${price.note ? ` ${price.note}` : ''} · rezervuojama ${o.duration} min`}
            </option>
          )
        })}
      </select>
      <div className="field-description" style={{ marginTop: '0.35rem' }}>
        Pagal pasirinkimą rezervuojamas laikas. Nepasirinkus rezervuojama paslaugos „Trukmė“.
      </div>
    </div>
  )
}
