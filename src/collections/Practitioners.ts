import type { CollectionConfig } from 'payload'

/**
 * Practitioners — the podologist as ONE record that is both the public
 * "Mūsų komanda" card and the bookable person (map #14 / ticket #17).
 *
 * Registered ONLY when `profile.multiPractitioner` (Vilnius) — see
 * `payload.config.ts`. Under `siauliai` this collection is unregistered, the
 * hardcoded `About.tsx` team section renders instead, and nothing here is
 * surfaced. The Šiauliai invariant therefore holds by construction.
 *
 * Services are OPT-OUT: a practitioner offers every active service minus the
 * ones in `excludedServices` (empty = all). The offering rule lives in the pure
 * `src/lib/practitioners.ts` helper; this collection only stores the exclusion
 * list.
 */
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
        description: 'Rodomas svetainėje ir siūlomas rezervuojant.',
      },
    },
    {
      name: 'excludedServices',
      type: 'relationship',
      relationTo: 'services',
      hasMany: true,
      label: 'Neteikiamos paslaugos',
      admin: {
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
      admin: {
        description: 'Neprivaloma. Susieja specialistą su prisijungimo paskyra.',
      },
    },
  ],
}
