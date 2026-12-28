import { APIError, type CollectionConfig } from 'payload'
import { resolveProfile } from '../lib/profile'
import { adminOnly, adminOnlyField } from '../lib/access'

/** Shown when deleting a Specialistas who has reviews (#39): deactivate instead. */
export const PRACTITIONER_HAS_REVIEWS_MESSAGE =
  'Šis specialistas turi atsiliepimų, todėl jo ištrinti negalima — pažymėkite jį neaktyviu ' +
  '(nuimkite varnelę „Aktyvus“). Atsiliepimai liks išsaugoti, bet nebus rodomi.'

/**
 * Practitioners (Specialistai) — the podologist as ONE record that is both the
 * public card and the bookable person (map #14 / ticket #17), and, since reviews
 * (map #37 / #39), the person an Atsiliepimas is about.
 *
 * Registered when `multiPractitioner || reviews` — see `registersPractitioners`
 * in `src/lib/profile.ts` and `payload.config.ts`:
 * - Vilnius (`multiPractitioner`): bookable people + team cards.
 * - Šiauliai (`reviews` only): review targets ONLY. Veneta and Lina are seeded
 *   (`seeds/siauliai.ts`); the hardcoded `About.tsx` team section still renders
 *   the homepage "Mūsų komanda", and bookings never reference a practitioner
 *   (`bookings.practitioner` stays `multiPractitioner`-only).
 *
 * Services are OPT-OUT: a practitioner offers every active service minus the
 * ones in `excludedServices` (empty = all). The offering rule lives in the pure
 * `src/lib/practitioners.ts` helper; this collection only stores the exclusion
 * list. It is booking-only, so it is hidden in the admin unless
 * `multiPractitioner` — but kept in the config on every clinic so the Payload
 * schema matches the shared migration chain (its `practitioners_rels` table).
 */

// Per-clinic profile, resolved once at module load (same pattern as Bookings).
const profile = resolveProfile()

export const Practitioners: CollectionConfig = {
  slug: 'practitioners',
  labels: {
    singular: 'Specialistas',
    plural: 'Specialistai',
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'title', 'order', 'active'],
  },
  access: {
    create: adminOnly,
    delete: adminOnly,
  },
  hooks: {
    beforeDelete: [
      // A review's `practitioner` is required, while Payload's relationship FK
      // is ON DELETE SET NULL — deleting a reviewed Specialistas would fail as a
      // raw constraint error (or orphan her reviews). Block it with a clear
      // message instead (#39). Counts reviews in ANY status: removed/erased
      // tombstones are evidence and must keep their Specialistas.
      async ({ req, id }) => {
        if (!profile.reviews) return
        const { totalDocs } = await req.payload.count({
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          collection: 'reviews' as any,
          where: { practitioner: { equals: id } },
          req,
        })
        if (totalDocs > 0) throw new APIError(PRACTITIONER_HAS_REVIEWS_MESSAGE, 400, undefined, true)
      },
    ],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      label: 'Vardas ir pavardė',
    },
    {
      name: 'photo',
      type: 'relationship',
      relationTo: 'media',
      required: true,
      label: 'Nuotrauka',
    },
    {
      name: 'title',
      type: 'text',
      label: 'Pareigos',
      admin: {
        description: 'Pvz. „Podologė" arba „Įkūrėja, podologė".',
      },
    },
    {
      name: 'bio',
      type: 'richText',
      label: 'Aprašymas',
    },
    {
      name: 'credentials',
      type: 'array',
      label: 'Kompetencijos',
      admin: {
        description: 'Trumpų privalumų sąrašas, rodomas kortelėje.',
      },
      fields: [
        {
          name: 'credential',
          type: 'text',
          required: true,
          label: 'Kompetencija',
        },
      ],
    },
    {
      name: 'order',
      type: 'number',
      label: 'Rikiavimas',
      admin: {
        description: 'Mažesnis skaičius rodomas pirmiau.',
      },
    },
    {
      name: 'active',
      type: 'checkbox',
      defaultValue: true,
      label: 'Aktyvus',
      admin: {
        // Profile-neutral: on Šiauliai a Specialistas is not bookable online.
        description:
          'Rodomas svetainėje. Neaktyvus specialistas paslepiamas, bet jo duomenys išsaugomi.',
      },
    },
    {
      name: 'excludedServices',
      type: 'relationship',
      relationTo: 'services',
      hasMany: true,
      label: 'Neteikiamos paslaugos',
      admin: {
        // Booking-only (which services this person can be booked for).
        hidden: !profile.multiPractitioner,
        description:
          'Paslaugos, kurių šis specialistas NETEIKIA. Tuščias sąrašas — ' +
          'teikia visas aktyvias paslaugas (nauja paslauga siūloma automatiškai, ' +
          'nebent ją čia pažymėsite).',
      },
    },
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      label: 'Naudotojo paskyra',
      // Decides who may moderate reviews about this Specialistas (#40).
      access: { create: adminOnlyField, update: adminOnlyField },
      admin: {
        description: 'Neprivaloma. Susieja specialistą su prisijungimo paskyra.',
      },
    },
  ],
}
