'use client'

import { useEffect, useState } from 'react'
import { useDocumentInfo, useFormFields } from '@payloadcms/ui'
import { findServiceOption } from '@/lib/serviceOptions'
import { addMinutes, hasBookingOverlap, type ExistingBooking } from '@/lib/bookingOverlap'

/**
 * Passive, non-blocking advisory on the manual-booking create form (ticket #18).
 *
 * Flags ONLY a genuine double-book — the chosen time overlapping an existing
 * booking for the same practitioner (one chair, one patient). It is
 * deliberately SILENT on "outside schedule / inside time off": booking outside
 * availability is the intended normal use of manual booking. It NEVER blocks
 * Save — staff click Save regardless. Best-effort: any lookup failure renders
 * nothing.
 *
 * Only shown while creating (no document id). On Šiauliai there is no
 * practitioner field, so the overlap check runs across the single shared
 * resource (all bookings that day).
 */
export function BookingOverlapWarning() {
  const { id } = useDocumentInfo()

  const date = useFormFields(([fields]) => fields?.date?.value as string | undefined)
  const timeSlot = useFormFields(([fields]) => fields?.timeSlot?.value as string | undefined)
  const service = useFormFields(([fields]) => fields?.service?.value as string | number | undefined)
  const serviceOption = useFormFields(
    ([fields]) => fields?.serviceOption?.value as string | undefined,
  )
  const practitioner = useFormFields(([fields]) => fields?.practitioner?.value as string | number | undefined)
  const durationOverride = useFormFields(
    ([fields]) => fields?.durationOverride?.value as number | undefined,
  )

  const [overlap, setOverlap] = useState(false)

  useEffect(() => {
    // Only advise on create, and only once the time-defining fields exist.
    if (id || !date || !timeSlot || !service) {
      setOverlap(false)
      return
    }

    let cancelled = false
    const controller = new AbortController()

    ;(async () => {
      try {
        // Resolve the candidate's duration (override, else the option, else the service).
        let duration = typeof durationOverride === 'number' ? durationOverride : null
        if (duration == null) {
          const sRes = await fetch(`/api/services/${service}?depth=0`, {
            credentials: 'include',
            signal: controller.signal,
          })
          if (!sRes.ok) return
          const sJson = await sRes.json()
          duration =
            findServiceOption(sJson, serviceOption)?.duration ??
            (typeof sJson?.duration === 'number' ? sJson.duration : null)
        }
        if (duration == null || duration <= 0) return

        const end = addMinutes(timeSlot, duration)
        if (!end) return

        // Day range for the selected date (dayOnly dates are stored at UTC midnight).
        const day = date.slice(0, 10)
        const dayStart = `${day}T00:00:00.000Z`
        const nextDay = new Date(`${day}T00:00:00.000Z`)
        nextDay.setUTCDate(nextDay.getUTCDate() + 1)
        const dayEnd = nextDay.toISOString()

        const params = new URLSearchParams()
        params.set('where[date][greater_than_equal]', dayStart)
        params.set('where[date][less_than]', dayEnd)
        params.set('where[status][in]', 'pending,confirmed')
        params.set('depth', '0')
        params.set('limit', '200')
        if (practitioner != null && practitioner !== '') {
          params.set('where[practitioner][equals]', String(practitioner))
        }

        const bRes = await fetch(`/api/bookings?${params.toString()}`, {
          credentials: 'include',
          signal: controller.signal,
        })
        if (!bRes.ok) return
        const bJson = await bRes.json()
        const existing: ExistingBooking[] = (bJson?.docs ?? []).map(
          (d: { timeSlot?: string; endTime?: string | null }) => ({
            timeSlot: d.timeSlot,
            endTime: d.endTime,
          }),
        )

        if (!cancelled) setOverlap(hasBookingOverlap({ start: timeSlot, end }, existing))
      } catch {
        // Advisory only — swallow and show nothing.
      }
    })()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [id, date, timeSlot, service, serviceOption, practitioner, durationOverride])

  if (!overlap) return null

  return (
    <div
      style={{
        padding: '0.75rem 1rem',
        margin: '0.5rem 0 1rem',
        background: 'var(--theme-warning-100, #fff4e5)',
        border: '1px solid var(--theme-warning-250, #f0b429)',
        borderRadius: '4px',
        color: 'var(--theme-warning-700, #8a5a00)',
        fontSize: '0.85rem',
      }}
    >
      ⚠️ Pasirinktas laikas sutampa su kita šio specialisto rezervacija tą dieną.
      Rezervaciją vis tiek galima išsaugoti.
    </div>
  )
}
