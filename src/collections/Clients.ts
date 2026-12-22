import type { CollectionConfig } from 'payload'
import { adminOnly } from '../lib/access'

/**
 * Clients — the per-clinic patient directory (map #14 / tickets #19, #24).
 *
 * Registered ONLY when `profile.clients` (Vilnius) — see `payload.config.ts`.
 * Under `siauliai` this collection is unregistered, the shared `bookings.client`
 * relation field is absent (its DB column exists via the migration but stays
 * null), online find-or-create is skipped, and today's free-text patient fields
 * are unchanged. The Šiauliai invariant therefore holds by construction.
 *
 * A booking keeps its own FROZEN snapshot of patient name/phone/email as entered
 * (`Bookings.patient*`); linking to a client never sources those live and never
 * mutates the client record — so a later edit to the client never rewrites
 * historical bookings.
 *
 * Phone and email are the dedup keys (phone first, then email); name is
 * lookup-only. At least one of phone/email is required so every client is
 * dedup-addressable. No CRM/notes fields, and no client-record auditing
 * (AuditLog stays booking-lifecycle only).
 *
 * Admin label: Pacientai / Pacientas (the medical register of the rest of the
 * UI); the code slug stays `clients`.
 */
export const Clients: CollectionConfig = {
  slug: 'clients',
  labels: {
    singular: 'Pacientas',
    plural: 'Pacientai',
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'phone', 'email', 'createdBy'],
    components: {
      // Staff directory search box (#19) — one query across name/phone/email
      // with per-field match annotation. Mounted above the native list table.
      beforeListTable: ['@/components/admin/ClientSearch#ClientSearch'],
    },
  },
  // Patient data: admin only.
  access: {
    read: adminOnly,
    create: adminOnly,
    update: adminOnly,
    delete: adminOnly,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      label: 'Vardas ir pavardė',
    },
    {
      name: 'phone',
      type: 'text',
      label: 'Telefonas',
      admin: {
        description: 'Reikalingas bent vienas kontaktas — telefonas arba el. paštas.',
      },
      // "At least one of phone/email" is enforced here on the phone (text) field,
      // mirroring AvailabilityWindows' sibling-aware validate. If neither this
      // field nor the sibling email is present, the record is not
      // dedup-addressable, so reject it. (A text-field validate keeps the
      // established, type-checked siblingData shape.)
      validate: (value: unknown, options: { siblingData?: { email?: unknown } }): true | string => {
        const phone = typeof value === 'string' ? value.trim() : ''
        const emailRaw = options?.siblingData?.email
        const email = typeof emailRaw === 'string' ? emailRaw.trim() : ''
        if (!phone && !email) {
          return 'Reikalingas bent vienas kontaktas — telefonas arba el. paštas.'
        }
        return true
      },
    },
    {
      name: 'email',
      type: 'email',
      label: 'El. paštas',
    },
    {
      name: 'createdBy',
      type: 'relationship',
      relationTo: 'users',
      label: 'Pridėjo',
      admin: {
        readOnly: true,
        description: 'Darbuotojas, pridėjęs pacientą. Tuščia — pacientas susikūrė per internetinę rezervaciją.',
      },
    },
  ],
  hooks: {
    beforeChange: [
      ({ data, req }) => {
        // Staff-created → stamp the creator. Online self-created (local API,
        // no req.user) leaves createdBy null, per #24.
        if (req.user && !data.createdBy) {
          data.createdBy = req.user.id
        }
        return data
      },
    ],
  },
}
