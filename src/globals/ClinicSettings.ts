import type { GlobalConfig } from 'payload'
import { adminOnlyField } from '../lib/access'
import {
  ONLINE_AMOUNT_MAX,
  ONLINE_AMOUNT_MIN,
  isOnlineAmount,
  isValidIban,
  normaliseIban,
} from '../lib/giftVoucherRules'
import { resolveProfile } from '../lib/profile'

export const ClinicSettings: GlobalConfig = {
  slug: 'clinic-settings',
  label: 'Klinikos nustatymai',
  admin: {
    group: 'Nustatymai',
  },
  fields: [
    {
      name: 'clinicName',
      type: 'text',
      required: true,
      label: 'Klinikos pavadinimas',
    },
    {
      name: 'phone',
      type: 'text',
      required: true,
      label: 'Telefonas',
    },
    {
      name: 'email',
      type: 'email',
      required: true,
      label: 'El. paštas',
      admin: {
        description: 'Viešas kontaktinis el. paštas (rodomas svetainėje ir laiškuose pacientams).',
      },
    },
    {
      name: 'notificationEmails',
      type: 'array',
      required: true,
      minRows: 1,
      label: 'Pranešimų gavėjai',
      // Alerts sent here carry patient data, so the list belongs to the admin.
      access: { read: adminOnlyField, update: adminOnlyField },
      labels: {
        singular: 'Gavėjas',
        plural: 'Gavėjai',
      },
      admin: {
        description: 'El. pašto adresai, į kuriuos siunčiami pranešimai apie naujas rezervacijas, atšaukimus ir kontaktų formos užklausas.',
      },
      fields: [
        {
          name: 'email',
          type: 'email',
          required: true,
          label: 'El. paštas',
        },
      ],
    },
    {
      name: 'address',
      type: 'text',
      required: true,
      label: 'Adresas',
    },
    {
      name: 'workingHoursStart',
      type: 'text',
      required: true,
      label: 'Darbo pradžia',
      admin: {
        description: 'Formatas: HH:MM, pvz. 09:00',
      },
    },
    {
      name: 'workingHoursEnd',
      type: 'text',
      required: true,
      label: 'Darbo pabaiga',
      admin: {
        description: 'Formatas: HH:MM, pvz. 18:00',
      },
    },
    {
      name: 'slotIntervalMinutes',
      type: 'select',
      required: true,
      defaultValue: '30',
      label: 'Laiko intervalas',
      options: [
        { label: '15 minučių', value: '15' },
        { label: '30 minučių', value: '30' },
        { label: '60 minučių', value: '60' },
      ],
      admin: {
        description: 'Rezervacijos laiko intervalas',
      },
    },
    {
      name: 'openDays',
      type: 'select',
      hasMany: true,
      required: true,
      label: 'Darbo dienos',
      options: [
        { label: 'Pirmadienis', value: 'monday' },
        { label: 'Antradienis', value: 'tuesday' },
        { label: 'Trečiadienis', value: 'wednesday' },
        { label: 'Ketvirtadienis', value: 'thursday' },
        { label: 'Penktadienis', value: 'friday' },
        { label: 'Šeštadienis', value: 'saturday' },
      ],
    },
    {
      // Gift vouchers (spec #61). Hidden, not removed, where the feature is off,
      // so both clinics keep one schema. All optional: the public pages stay
      // hidden until the payment and seller details are filled in. The payee and
      // IBAN live only here, never in code or a seed: this repository is public.
      name: 'giftVouchers',
      type: 'group',
      // Buyers pay into this account, so a content editor must not be able to change it.
      access: { read: adminOnlyField, update: adminOnlyField },
      label: 'Dovanų kuponai',
      admin: {
        hidden: !resolveProfile().giftCards,
        description:
          'Kol neužpildyti gavėjas, sąskaita, pardavėjo duomenys ir galiojimo data, dovanų kuponų puslapis svetainėje nerodomas.',
      },
      fields: [
        {
          name: 'payee',
          type: 'text',
          label: 'Mokėjimo gavėjas',
          admin: { description: 'Vardas ir pavardė, kaip banko sąskaitoje.' },
        },
        {
          name: 'iban',
          type: 'text',
          label: 'Sąskaita (IBAN)',
          hooks: {
            beforeValidate: [({ value }) => (typeof value === 'string' ? normaliseIban(value) || null : value)],
          },
          validate: (value: unknown) =>
            !value || isValidIban(String(value)) || 'Neteisingas sąskaitos numeris. Patikrinkite, ar nėra rašybos klaidos.',
        },
        {
          name: 'sellerIdentity',
          type: 'text',
          label: 'Pardavėjo duomenys',
          admin: {
            description:
              'Rodoma taisyklėse ir ant kupono, pvz., „Vardas Pavardė, individualios veiklos pažyma Nr. …“.',
          },
        },
        {
          name: 'validUntil',
          type: 'date',
          label: 'Kuponai galioja iki',
          admin: {
            date: { pickerAppearance: 'dayOnly', displayFormat: 'yyyy-MM-dd' },
            description:
              'Taikoma naujiems kuponams; jau parduotų data nesikeičia. Likus mažiau nei 30 dienų, užsakymai svetainėje sustoja, kol nustatysite naują datą.',
          },
        },
        {
          name: 'amounts',
          type: 'array',
          label: 'Siūlomos sumos',
          labels: { singular: 'Suma', plural: 'Sumos' },
          fields: [
            {
              name: 'amount',
              type: 'number',
              required: true,
              label: 'Suma, €',
              admin: { step: 1 },
              validate: (value: unknown) =>
                isOnlineAmount(value) ||
                `Suma turi būti sveikais eurais, nuo ${ONLINE_AMOUNT_MIN} iki ${ONLINE_AMOUNT_MAX} €.`,
            },
          ],
        },
        {
          name: 'alertEmails',
          type: 'array',
          label: 'Pranešimų apie kuponus gavėjai',
          labels: { singular: 'Gavėjas', plural: 'Gavėjai' },
          fields: [{ name: 'email', type: 'email', required: true, label: 'El. paštas' }],
        },
      ],
    },
  ],
}
