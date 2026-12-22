import type { CollectionConfig } from 'payload'
import { parseTimeToMinutes } from '../lib/time'
import { adminOnly, loggedIn } from '../lib/access'
import { resolveProfile } from '../lib/profile'

// Per-clinic profile, resolved once at module load (map #14 / ticket #15).
// Under `grafikas` (Vilnius) availability-windows is the one-off extra-opening
// layer, so each window may belong to a practitioner; the `practitioner`
// relation below is registered only then. Under `siauliai` the field is absent
// and this collection's config is byte-for-byte unchanged — the shared DB
// column `practitioner_id` exists via the migration but stays null and ignored.
const profile = resolveProfile()

export const AvailabilityWindows: CollectionConfig = {
  slug: 'availability-windows',
  labels: {
    singular: 'Darbo laikas',
    plural: 'Darbo laikai',
  },
  admin: {
    useAsTitle: 'date',
    defaultColumns: ['date', 'startTime', 'endTime', 'note', 'createdBy'],
  },
  access: {
    read: loggedIn,
    create: adminOnly,
    update: adminOnly,
    delete: adminOnly,
  },
  fields: [
    {
      name: 'date',
      type: 'date',
      required: true,
      label: 'Data',
      admin: {
        date: {
          pickerAppearance: 'dayOnly',
          displayFormat: 'yyyy-MM-dd EEEE',
        },
      },
    },
    // Vilnius-only: which practitioner this one-off opening is for. Optional/
    // nullable (#15 invariant) — null on every Šiauliai row. Registered only
    // under `grafikas`, so Šiauliai's AvailabilityWindows config is unchanged.
    ...(profile.scheduleMode === 'grafikas'
      ? [
          {
            name: 'practitioner',
            type: 'relationship' as const,
            // 'practitioners' is a Vilnius-only collection; the generated
            // CollectionSlug type (built under siauliai) omits it.
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            relationTo: 'practitioners' as any,
            label: 'Specialistas',
          },
        ]
      : []),
    {
      name: 'startTime',
      type: 'text',
      required: true,
      label: 'Pradžios laikas',
      admin: {
        description: 'Atidaryta nuo. Formatas: 9:00, 09:00 arba 9.00.',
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
        description: 'Atidaryta iki. Formatas: 12:00 arba 12.00.',
      },
      validate: (value: unknown, options: { siblingData?: { startTime?: unknown } }): true | string => {
        if (typeof value !== 'string' || parseTimeToMinutes(value) === null) {
          return 'Neteisingas laiko formatas (pvz. 12:00 arba 12.00).'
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
        description: 'Neprivaloma pastaba (pvz. „tik šią savaitę").',
      },
    },
    {
      name: 'createdBy',
      type: 'relationship',
      relationTo: 'users',
      label: 'Pridėjo',
      admin: {
        readOnly: true,
      },
    },
  ],
  hooks: {
    beforeChange: [
      ({ data, req }) => {
        if (req.user && !data.createdBy) {
          data.createdBy = req.user.id
        }
        return data
      },
    ],
  },
}
