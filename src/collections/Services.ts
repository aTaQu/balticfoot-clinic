import type { CollectionConfig } from 'payload'
import { resolveProfile } from '../lib/profile'

// Per-clinic profile, resolved once at module load (same pattern as Bookings).
const profile = resolveProfile()

// The "nuo", price/duration range, price note and order fields feed only the Vilnius
// homepage price table (`VilniusServices`). Šiauliai's table is its own
// per-specialist catalog in code, so there they would do nothing: hidden, not
// removed, so both clinics keep one schema (same as `excludedServices`).
const hiddenOffVilnius = profile.key !== 'vilnius'

/** "To" must be above "from" when set; empty means a single value. */
function aboveFrom(fromField: 'price' | 'duration', message: string) {
  return (value: unknown, options: { siblingData?: Record<string, unknown> }): true | string => {
    if (value === null || value === undefined || value === '') return true
    const from = options?.siblingData?.[fromField]
    if (typeof value !== 'number' || (typeof from === 'number' && value <= from)) return message
    return true
  }
}

export const Services: CollectionConfig = {
  slug: 'services',
  labels: {
    singular: 'Paslauga',
    plural: 'Paslaugos',
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'price', 'duration', 'active'],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      label: 'Pavadinimas',
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      label: 'URL fragmentas',
      admin: {
        description: 'URL fragmentas, pvz. aparatinis-pedikiuras',
      },
    },
    {
      name: 'price',
      type: 'number',
      required: true,
      label: 'Kaina',
      admin: {
        description: 'Kaina (EUR)',
      },
    },
    {
      name: 'priceFrom',
      type: 'checkbox',
      defaultValue: false,
      label: 'Kaina „nuo“',
      admin: {
        hidden: hiddenOffVilnius,
        description:
          'Pažymėjus kainoraštyje rodoma „nuo 60 €“. Netaikoma, jei įrašyta „Kaina iki“.',
      },
    },
    {
      name: 'priceTo',
      type: 'number',
      label: 'Kaina iki',
      validate: aboveFrom('price', 'Kaina „iki“ turi būti didesnė už kainą.'),
      admin: {
        hidden: hiddenOffVilnius,
        description:
          'Neprivaloma. Užpildžius kainoraštyje rodoma „60–80 €“, palikus tuščią – „60 €“.',
      },
    },
    {
      name: 'priceNote',
      type: 'text',
      label: 'Pastaba po kainos',
      admin: {
        hidden: hiddenOffVilnius,
        description:
          'Neprivaloma, rodoma po kaina smulkesniu šriftu, pvz. „už nagą“ arba „antras nagas +30 €“.',
      },
    },
    {
      name: 'duration',
      type: 'number',
      required: true,
      label: 'Trukmė',
      admin: {
        description: 'Trukmė (minutėmis)',
      },
    },
    {
      name: 'durationTo',
      type: 'number',
      label: 'Trukmė iki',
      validate: aboveFrom('duration', 'Trukmė „iki“ turi būti ilgesnė už trukmę.'),
      admin: {
        hidden: hiddenOffVilnius,
        description:
          'Neprivaloma, minutėmis. Užpildžius rodoma „30–60 min“. Rezervacijos laikas visada skaičiuojamas pagal „Trukmė“.',
      },
    },
    {
      name: 'order',
      type: 'number',
      label: 'Eilės tvarka',
      admin: {
        hidden: hiddenOffVilnius,
        description: 'Vieta kainoraštyje: mažesnis skaičius rodomas aukščiau. Be numerio – sąrašo gale.',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Aprašymas',
    },
    {
      name: 'shortDescription',
      type: 'textarea',
      label: 'Trumpas aprašymas',
    },
    {
      name: 'icon',
      type: 'text',
      label: 'Ikona',
    },
    {
      name: 'active',
      type: 'checkbox',
      defaultValue: true,
      required: true,
      label: 'Aktyvi',
    },
  ],
}
