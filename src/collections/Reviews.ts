import type { CollectionConfig, FieldAccess } from 'payload'
import { adminOnly } from '../lib/access'
import { REVIEW_REMOVAL_REASONS, REVIEW_STATUSES } from '../lib/reviewRules'

/**
 * Reviews (Atsiliepimai) — a patient's review of ONE Specialistas (map #37;
 * spec #43; decisions #39–#41 in docs/DECISIONS.md). Ticket R2 (#47).
 *
 * Registered only when `profile.reviews` (see `payload.config.ts`); the table
 * comes from the shared migration chain (`20261215_120000.ts`) and stays empty
 * on a clinic with the flag off.
 *
 * Nothing here is writable through Payload's access-controlled API (admin UI or
 * REST):
 * - **create** — only the submission module (`src/lib/reviews.ts`) creates
 *   reviews, via the local API, after its input rules / honeypot / duplicate
 *   checks. No public REST create, and no staff-written reviews.
 * - **update** — review content is immutable (#40: editing a signed review is
 *   manipulation). Status and the removal/restore fields change only through
 *   the moderation module (`src/lib/reviewModeration.ts`, R4) and the purge
 *   (R6), both server-side.
 * - **delete** — never (#40): removal leaves a tombstone, it does not delete.
 * - **read** — admin only: surname and email are private.
 *
 * Personal fields are NOT `required` at schema level, on purpose: a purged or
 * erased review blanks them (spec #43 "Blanking") and must still save. "Required
 * on submit" is enforced by the input rules (`src/lib/reviewRules.ts`).
 */

const never = () => false
const locked: { update: FieldAccess } = { update: never }

export const Reviews: CollectionConfig = {
  slug: 'reviews',
  labels: {
    singular: 'Atsiliepimas',
    plural: 'Atsiliepimai',
  },
  admin: {
    useAsTitle: 'firstName',
    // Specialistas + Būsena are the moderation columns (R4 #49); both are
    // filterable through the list view's native filter builder.
    defaultColumns: ['firstName', 'practitioner', 'status', 'createdAt'],
    listSearchableFields: ['firstName', 'surname', 'email'],
    description:
      'Atsiliepimai skelbiami iš karto. Jų turinio redaguoti ar ištrinti negalima.',
  },
  access: {
    read: adminOnly,
    create: never,
    update: never,
    delete: never,
  },
  fields: [
    {
      name: 'practitioner',
      type: 'relationship',
      // `practitioners` is absent from CollectionSlug until types regenerate.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      relationTo: 'practitioners' as any,
      required: true,
      label: 'Specialistas',
      access: locked,
    },
    {
      name: 'firstName',
      type: 'text',
      label: 'Vardas',
      access: locked,
    },
    {
      name: 'surname',
      type: 'text',
      label: 'Pavardė',
      access: locked,
      admin: { description: 'Neskelbiama — viešai rodoma tik pirmoji raidė.' },
    },
    {
      name: 'email',
      type: 'email',
      label: 'El. paštas',
      access: locked,
      admin: { description: 'Neskelbiamas.' },
    },
    {
      name: 'text',
      type: 'textarea',
      label: 'Atsiliepimas',
      access: locked,
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'published',
      index: true,
      label: 'Būsena',
      options: REVIEW_STATUSES.map((s) => ({ ...s })),
      access: locked,
    },
    {
      name: 'consentAt',
      type: 'date',
      label: 'Sutikimo laikas',
      access: locked,
      admin: { date: { pickerAppearance: 'dayAndTime' } },
    },
    {
      name: 'consentVersion',
      type: 'text',
      label: 'Sutikimo teksto versija',
      access: locked,
    },
    {
      // SHA-256 of the single-use withdrawal token (the raw token only ever
      // travels in the reviewer's email — R5). Never readable through the API.
      name: 'withdrawalTokenHash',
      type: 'text',
      index: true,
      access: { read: never, update: never },
      admin: { hidden: true },
    },
    // --- Moderation (#40): written by R4's removal/restore actions ---------
    {
      name: 'removedAt',
      type: 'date',
      label: 'Pašalinta',
      access: locked,
      admin: { date: { pickerAppearance: 'dayAndTime' } },
    },
    {
      // Null when the reviewer withdrew consent via the emailed link.
      name: 'removedBy',
      type: 'relationship',
      relationTo: 'users',
      label: 'Pašalino',
      access: locked,
    },
    {
      name: 'removalReason',
      type: 'select',
      label: 'Pašalinimo pagrindas',
      options: REVIEW_REMOVAL_REASONS.map((r) => ({ ...r })),
      access: locked,
    },
    {
      name: 'removalNote',
      type: 'textarea',
      label: 'Pašalinimo pastaba',
      access: locked,
    },
    {
      name: 'restoredAt',
      type: 'date',
      label: 'Grąžinta',
      access: locked,
      admin: { date: { pickerAppearance: 'dayAndTime' } },
    },
    {
      name: 'restoredBy',
      type: 'relationship',
      relationTo: 'users',
      label: 'Grąžino',
      access: locked,
    },
    {
      // Pašalinti / Grąžinti (R4 #49) — calls /api/admin/reviews/[id]/{remove,restore}.
      // A `ui` field: no column, no migration.
      name: 'reviewActions',
      type: 'ui',
      label: 'Veiksmai',
      admin: {
        components: {
          Field: '@/components/admin/ReviewActions#ReviewActionsAfterFields',
        },
      },
    },
  ],
}
