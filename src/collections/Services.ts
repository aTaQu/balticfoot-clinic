import type { CollectionConfig } from 'payload'
import { resolveProfile } from '../lib/profile'
import { adminOnly } from '../lib/access'

// Per-clinic profile, resolved once at module load (same pattern as Bookings).
const profile = resolveProfile()

// Both price lists read their prices from here. The duration range and order feed
// only the Vilnius table (Šiauliai's list has no durations and its order is laid
// out in `services-catalog.ts`), and Veneta's price exists only in Šiauliai. Where
// a field would do nothing it is hidden, not removed, so both clinics keep one
// schema (same as `excludedServices`).
const hiddenOffVilnius = profile.key !== 'vilnius'
const hiddenOffSiauliai = profile.key !== 'siauliai'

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
  // Bookings reference services, so staff deactivate them instead of deleting.
  access: {
    delete: adminOnly,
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
      name: 'priceVeneta',
      type: 'number',
      label: 'Kaina pas Venetą',
      admin: {
        hidden: hiddenOffSiauliai,
        description:
          'Pildyti tik jei Venetos ir Linos kainos skiriasi. Tada „Kaina“ yra Linos kaina (ji rodoma ir registracijos formoje), o kainoraštyje rodomos abi.',
      },
    },
    {
      name: 'priceFrom',
      type: 'checkbox',
      defaultValue: false,
      label: 'Kaina „nuo“',
      admin: {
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
        description:
          'Neprivaloma. Užpildžius kainoraštyje rodoma „60–80 €“, palikus tuščią – „60 €“.',
      },
    },
    {
      name: 'priceNote',
      type: 'text',
      label: 'Pastaba po kainos',
      admin: {
        description:
          'Neprivaloma, rodoma prie kainos, pvz. „už nagą“ arba „antras nagas +30 €“.',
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
