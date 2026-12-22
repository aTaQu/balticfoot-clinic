import type { CollectionConfig } from 'payload'
import { parseTimeToMinutes } from '../lib/time'
import { adminOnly, loggedIn } from '../lib/access'

/**
 * Darbo grafikas — a practitioner's recurring weekly work schedule
 * (map #14 / ticket #16, Vilnius-only).
 *
 * Registered ONLY when `profile.scheduleMode === 'grafikas'` (Vilnius) — see
 * `payload.config.ts`. Under `siauliai` this collection is unregistered and the
 * availability engine never queries it; the Šiauliai invariant holds by
 * construction.
 *
 * One row = one weekday band. A normal week is a couple of rows
 * (e.g. "Pirm–Penkt 09–17"); split shifts are multiple rows for the same
 * weekday; lunch is simply the gap between two bands — not a first-class
 * concept. The availability engine materialises a day's open windows as the
 * union of the bands whose `days` include that weekday, plus any one-off
 * `availability-windows`, minus `practitioner-time-off` punch-outs.
 */
export const PractitionerSchedules: CollectionConfig = {
  slug: 'practitioner-schedules',
  labels: {
    singular: 'Darbo grafikas',
    plural: 'Darbo grafikai',
  },
  admin: {
    useAsTitle: 'practitioner',
    defaultColumns: ['practitioner', 'days', 'startTime', 'endTime'],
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
      name: 'days',
      type: 'select',
      hasMany: true,
      required: true,
      label: 'Savaitės dienos',
      admin: {
        description: 'Dienos, kuriomis galioja ši darbo juosta.',
      },
      options: [
        { label: 'Pirmadienis', value: 'monday' },
        { label: 'Antradienis', value: 'tuesday' },
        { label: 'Trečiadienis', value: 'wednesday' },
        { label: 'Ketvirtadienis', value: 'thursday' },
        { label: 'Penktadienis', value: 'friday' },
        { label: 'Šeštadienis', value: 'saturday' },
        { label: 'Sekmadienis', value: 'sunday' },
      ],
    },
    {
      name: 'startTime',
      type: 'text',
      required: true,
      label: 'Pradžios laikas',
      admin: {
        description: 'Darbo pradžia. Formatas: 9:00, 09:00 arba 9.00.',
      },
      validate: (value: unknown): true | string => {
        if (typeof value !== 'string' || parseTimeToMinutes(value) === null) {
          return 'Neteisingas laiko formatas (pvz. 9:00 arba 9.00).'
        }
        return true
      },
    },
    {
      name: 'endTime',
      type: 'text',
      required: true,
      label: 'Pabaigos laikas',
      admin: {
        description: 'Darbo pabaiga. Formatas: 17:00 arba 17.00.',
      },
      validate: (value: unknown, options: { siblingData?: { startTime?: unknown } }): true | string => {
        if (typeof value !== 'string' || parseTimeToMinutes(value) === null) {
          return 'Neteisingas laiko formatas (pvz. 17:00 arba 17.00).'
        }
        const startRaw = options?.siblingData?.startTime
        const start = typeof startRaw === 'string' ? parseTimeToMinutes(startRaw) : null
        const end = parseTimeToMinutes(value)
        if (start !== null && end !== null && end <= start) {
          return 'Pabaigos laikas turi būti vėlesnis už pradžios laiką.'
        }
        return true
      },
    },
    {
      name: 'note',
      type: 'text',
      label: 'Pastaba',
      admin: {
        description: 'Neprivaloma pastaba (pvz. „trumpoji diena").',
      },
    },
  ],
}
