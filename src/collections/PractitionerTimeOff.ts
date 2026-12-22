import type { CollectionConfig } from 'payload'
import { parseTimeToMinutes } from '../lib/time'
import { adminOnly, loggedIn } from '../lib/access'

/**
 * Nedarbo laikas — a practitioner's time off, punched out of their Darbo
 * grafikas (map #14 / ticket #16, Vilnius-only).
 *
 * Registered ONLY when `profile.scheduleMode === 'grafikas'` (Vilnius) — see
 * `payload.config.ts`. Under `siauliai` this collection is unregistered; the
 * Šiauliai invariant holds by construction.
 *
 * Two shapes, discriminated by whether the times are set:
 * - **Whole-day block** (times empty) ⇒ every day in `startDate..endDate`
 *   inclusive is closed. One row covers a two-week holiday — the common bulk
 *   case.
 * - **Single-day timed cut** (times set) ⇒ `[startTime, endTime)` is removed
 *   from that one day; validation forces `startDate == endDate`.
 *
 * In the availability engine a punch-out ALWAYS wins a collision: open windows
 * are unioned first, then the punch-outs are subtracted — a whole-day block
 * clears the day even over an explicit one-off opening.
 */

/** Normalise a Payload date field (ISO string or Date) to YYYY-MM-DD. */
function dateString(value: unknown): string | null {
  if (typeof value === 'string') return value.split('T')[0]
  if (value instanceof Date) return value.toISOString().split('T')[0]
  return null
}

export const PractitionerTimeOff: CollectionConfig = {
  slug: 'practitioner-time-off',
  labels: {
    singular: 'Nedarbo laikas',
    plural: 'Nedarbo laikai',
  },
  admin: {
    useAsTitle: 'startDate',
    defaultColumns: ['practitioner', 'startDate', 'endDate', 'startTime', 'endTime'],
  },
  access: {
    read: loggedIn,
    create: adminOnly,
    update: adminOnly,
    delete: adminOnly,
  },
  fields: [
    {
      name: 'practitioner',
      type: 'relationship',
      // 'practitioners' is a Vilnius-only collection; the generated
      // CollectionSlug type (built under siauliai) omits it.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      relationTo: 'practitioners' as any,
      required: true,
      label: 'Specialistas',
    },
    {
      name: 'startDate',
      type: 'date',
      required: true,
      label: 'Nuo (data)',
      admin: {
        date: {
          pickerAppearance: 'dayOnly',
          displayFormat: 'yyyy-MM-dd EEEE',
        },
      },
    },
    {
      name: 'endDate',
      type: 'date',
      label: 'Iki (data imtinai)',
      admin: {
        description: 'Palikus tuščią — tik pradžios diena. Laikų laukai turi būti tušti, kad galiotų kelioms dienoms.',
        date: {
          pickerAppearance: 'dayOnly',
          displayFormat: 'yyyy-MM-dd EEEE',
        },
      },
      validate: (value: unknown, options: { siblingData?: { startDate?: unknown } }): true | string => {
        if (value === undefined || value === null || value === '') return true
        const end = dateString(value)
        const start = dateString(options?.siblingData?.startDate)
        if (start !== null && end !== null && end < start) {
          return 'Pabaigos data negali būti ankstesnė už pradžios datą.'
        }
        return true
      },
    },
    {
      name: 'startTime',
      type: 'text',
      label: 'Nuo (laikas)',
      admin: {
        description: 'Neprivaloma. Užpildžius — vienos dienos dalinis nedarbas (pvz. 12:00).',
      },
      validate: (value: unknown): true | string => {
        if (value === undefined || value === null || value === '') return true
        if (typeof value !== 'string' || parseTimeToMinutes(value) === null) {
          return 'Neteisingas laiko formatas (pvz. 12:00 arba 12.00).'
        }
        return true
      },
    },
    {
      name: 'endTime',
      type: 'text',
      label: 'Iki (laikas)',
      admin: {
        description: 'Neprivaloma. Pildoma kartu su „Nuo (laikas)".',
      },
      validate: (
        value: unknown,
        options: {
          siblingData?: {
            startTime?: unknown
            startDate?: unknown
            endDate?: unknown
          }
        },
      ): true | string => {
        const startTimeRaw = options?.siblingData?.startTime
        const hasStartTime = typeof startTimeRaw === 'string' && startTimeRaw !== ''
        const hasEndTime = typeof value === 'string' && value !== ''

        // Whole-day block: neither time set — valid.
        if (!hasStartTime && !hasEndTime) return true

        // Timed cut: both times required.
        if (!hasStartTime || !hasEndTime) {
          return 'Daliniam nedarbui užpildykite abu laikus (nuo ir iki), arba palikite abu tuščius visai dienai.'
        }
        if (typeof value !== 'string' || parseTimeToMinutes(value) === null) {
          return 'Neteisingas laiko formatas (pvz. 16:00 arba 16.00).'
        }
        const start = parseTimeToMinutes(startTimeRaw as string)
        const end = parseTimeToMinutes(value)
        if (start !== null && end !== null && end <= start) {
          return 'Pabaigos laikas turi būti vėlesnis už pradžios laiką.'
        }
        // A timed cut applies to a single day.
        const startDate = dateString(options?.siblingData?.startDate)
        const endDate = dateString(options?.siblingData?.endDate)
        if (startDate !== null && endDate !== null && endDate !== startDate) {
          return 'Dalinis (su laikais) nedarbas galioja tik vienai dienai — pradžios ir pabaigos datos turi sutapti.'
        }
        return true
      },
    },
    {
      name: 'note',
      type: 'text',
      label: 'Pastaba',
      admin: {
        description: 'Neprivaloma pastaba (pvz. „atostogos").',
      },
    },
  ],
  hooks: {
    beforeChange: [
      ({ data }) => {
        // Default the end date to the start date — a single-day punch-out is
        // just a start date with the times either empty (whole day) or set
        // (timed cut).
        if (data.startDate && !data.endDate) {
          data.endDate = data.startDate
        }
        return data
      },
    ],
  },
}
