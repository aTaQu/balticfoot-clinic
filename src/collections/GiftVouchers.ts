import type { CollectionConfig, Field, FieldAccess } from 'payload'
import { adminOnly } from '../lib/access'
import { GIFT_VOUCHER_PAYMENT_METHODS, GIFT_VOUCHER_STATUSES, isWholeEuroAmount } from '../lib/giftVoucherRules'
import { deliverStaffSale, type CouponRow } from '../lib/giftVoucherCoupon'
import { prepareNewVoucher } from '../lib/giftVoucherCreate'

/**
 * Gift vouchers (Dovanų kuponai) — one record per coupon, whose first status is
 * the order (spec #61; ticket G1 #62; decisions in docs/DECISIONS.md).
 *
 * Registered only when `profile.giftCards`; the table comes from the shared
 * migration chain and stays empty on a clinic with the flag off.
 *
 * Staff may create a coupon (a sale outside the site, or one from the register
 * kept before the site did this) and fix mistakes until it is closed. Everything else —
 * status, number, dates, who did what — changes only through
 * `src/lib/giftVouchers.ts`, which writes via the local API and so bypasses the
 * locks below. Nothing is ever deleted here: it is the accounting trail.
 *
 * Personal fields are nullable columns, because they are blanked some months
 * after a coupon closes and the row must still save.
 */

const never = () => false

/** Set by the server only. */
const serverOnly = { create: never, update: never }
/** Staff choose it when creating, never afterwards. */
const createOnly = { update: never }
const OPEN_STATUSES = ['awaiting_payment', 'active']
/** Fixable until the coupon is used, expired, lapsed or withdrawn. */
const whileOpen: { update: FieldAccess } = {
  update: ({ doc }) => OPEN_STATUSES.includes(doc?.status),
}
/** As above, but an online order's amount is fixed once paid: it is what the buyer transferred. */
const amountFixable: { update: FieldAccess } = {
  update: ({ doc }) =>
    doc?.status === 'awaiting_payment' || (doc?.status === 'active' && doc?.source === 'staff'),
}

/** With the year: a coupon's dates are often in the next one. */
const DAY_PICKER = { pickerAppearance: 'dayOnly', displayFormat: 'yyyy-MM-dd' } as const
const TIME_PICKER = { pickerAppearance: 'dayAndTime', displayFormat: 'yyyy-MM-dd HH:mm' } as const

const filled = (name: string) => (data: Record<string, unknown>) => Boolean(data?.[name])

/** A server-set date, shown once it has a value. */
const stamp = (name: string, label: string, picker: typeof DAY_PICKER | typeof TIME_PICKER = TIME_PICKER): Field => ({
  name,
  type: 'date',
  label,
  access: serverOnly,
  admin: { condition: filled(name), date: picker },
})

/** The login that did something, shown once it has a value. */
const actor = (name: string, label: string): Field => ({
  name,
  type: 'relationship',
  relationTo: 'users',
  label,
  access: serverOnly,
  admin: { condition: filled(name) },
})

export const GiftVouchers: CollectionConfig = {
  slug: 'gift-vouchers',
  labels: {
    singular: 'Dovanų kuponas',
    plural: 'Dovanų kuponai',
  },
  admin: {
    useAsTitle: 'number',
    defaultColumns: ['number', 'status', 'amount', 'recipientName', 'validUntil'],
    listSearchableFields: ['number', 'recipientName', 'buyerName', 'buyerEmail'],
    description:
      'Ieškokite pagal numerį arba gavėjo vardą. Kad matytumėte dar nepanaudotus kuponus, filtruokite pagal būseną „Galioja“.',
  },
  // Buyers' personal data and money: admin only (docs/DECISIONS.md, "Roles").
  access: {
    read: adminOnly,
    create: adminOnly,
    update: adminOnly,
    delete: never,
  },
  hooks: {
    beforeChange: [
      ({ data, operation, req }) => (operation === 'create' ? prepareNewVoucher(data, req) : data),
    ],
    afterChange: [
      async ({ doc, operation, req }) => {
        if (operation === 'create') await deliverStaffSale(doc as CouponRow, req)
      },
    ],
  },
  fields: [
    {
      name: 'number',
      type: 'text',
      unique: true,
      index: true,
      label: 'Numeris',
      access: createOnly,
      admin: {
        description:
          'Palikite tuščią – numeris bus suteiktas automatiškai. Jei kuponas jau parduotas anksčiau, įrašykite jo numerį, pvz., PD-2026-001.',
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'awaiting_payment',
      index: true,
      label: 'Būsena',
      options: GIFT_VOUCHER_STATUSES.map((s) => ({ ...s })),
      access: serverOnly,
      admin: { condition: (_data, _sibling, { operation }) => operation !== 'create' },
    },
    {
      name: 'amount',
      type: 'number',
      required: true,
      label: 'Suma, €',
      access: amountFixable,
      validate: (value: unknown) => isWholeEuroAmount(value) || 'Įrašykite sumą sveikais eurais.',
      admin: {
        step: 1,
        description: 'Svetainėje užsakyto kupono sumos po apmokėjimo keisti nebegalima.',
      },
    },
    {
      name: 'recipientName',
      type: 'text',
      label: 'Gavėjo vardas ir pavardė',
      access: whileOpen,
      validate: (value: unknown, { data, operation }: { data: Partial<Record<string, unknown>>; operation?: string }) => {
        const required = operation === 'create' || OPEN_STATUSES.includes(data?.status as string)
        if (required && !(typeof value === 'string' && value.trim())) return 'Įrašykite, kam skiriamas kuponas.'
        return true
      },
      admin: {
        description:
          'Taip, kaip turi būti užrašyta ant kupono. Jei taisote jau išsiųstą kuponą, išsaugokite ir išsiųskite jį dar kartą.',
      },
    },
    {
      name: 'buyerName',
      type: 'text',
      label: 'Pirkėjo vardas',
      access: whileOpen,
    },
    {
      name: 'buyerEmail',
      type: 'email',
      label: 'Pirkėjo el. paštas',
      access: whileOpen,
      admin: {
        description:
          'Įrašius adresą naujam kuponui, kuponas šiuo adresu išsiunčiamas iš karto. Jei pirkėjas kuponą jau turi, įrašykite adresą vėliau.',
      },
    },
    {
      name: 'paymentMethod',
      type: 'select',
      required: true,
      defaultValue: 'transfer',
      label: 'Mokėjimo būdas',
      options: GIFT_VOUCHER_PAYMENT_METHODS.map((m) => ({ ...m })),
      access: createOnly,
    },
    {
      name: 'orderedAt',
      type: 'date',
      required: true,
      defaultValue: () => new Date().toISOString(),
      label: 'Pardavimo data',
      access: createOnly,
      admin: {
        date: DAY_PICKER,
        description: 'Pagal šią datą nustatomi numerio metai.',
      },
    },
    {
      name: 'validUntil',
      type: 'date',
      index: true,
      label: 'Galioja iki',
      access: createOnly,
      admin: {
        date: DAY_PICKER,
        description: 'Palikite tuščią – bus įrašyta data iš Klinikos nustatymų.',
      },
    },
    {
      name: 'source',
      type: 'select',
      label: 'Pardavimo vieta',
      options: [
        { label: 'Svetainėje', value: 'online' },
        { label: 'Įvedė darbuotojas', value: 'staff' },
      ],
      access: serverOnly,
      admin: { condition: filled('source') },
    },
    stamp('paymentDueAt', 'Apmokėti iki', DAY_PICKER),
    stamp('paidAt', 'Apmokėta'),
    actor('paidBy', 'Apmokėjimą pažymėjo'),
    stamp('couponSentAt', 'Kuponas išsiųstas'),
    stamp('redeemedAt', 'Panaudota'),
    actor('redeemedBy', 'Panaudojimą pažymėjo'),
    stamp('withdrawnAt', 'Atsisakyta'),
    {
      name: 'withdrawalName',
      type: 'text',
      label: 'Atsisakė (vardas)',
      access: serverOnly,
      admin: { condition: filled('withdrawalName') },
    },
    {
      name: 'withdrawalChannel',
      type: 'select',
      label: 'Kaip atsisakyta',
      options: [
        { label: 'Svetainėje', value: 'online' },
        { label: 'Per darbuotoją', value: 'staff' },
      ],
      access: serverOnly,
      admin: { condition: filled('withdrawalChannel') },
    },
    actor('withdrawnBy', 'Atsisakymą įvedė'),
    stamp('refundDueAt', 'Grąžinti pinigus iki', DAY_PICKER),
    stamp('refundedAt', 'Pinigai grąžinti'),
    actor('refundedBy', 'Grąžinimą pažymėjo'),
    {
      // A `ui` field: no column, no migration.
      name: 'voucherActions',
      type: 'ui',
      label: 'Veiksmai',
      admin: {
        components: { Field: '@/components/admin/GiftVoucherActions#GiftVoucherActions' },
      },
    },
  ],
}
