import type { CollectionConfig, PayloadRequest } from 'payload'
import { resolveProfile } from '../lib/profile'
import { adminOnly } from '../lib/access'
import { formatDateLT } from '../lib/format'
import { findServiceOption, withOptionLabel } from '../lib/serviceOptions'
import { formatFormPrice } from '../lib/servicePriceLabels'
import { sendEmail } from '../lib/notifications/email'
import {
  deriveBookingSource,
  resolveStaffStatus,
  shouldSendPatientConfirmation,
} from '../lib/manualBooking'
import { defaultBookingPractitioner, validateBookingPractitioner } from '../lib/bookingPractitioner'

// Per-clinic profile, resolved once at module load (map #14 / ticket #15).
// The `practitioner` relation below is a shared, nullable column (#15): its DB
// column exists on every clinic via the shared migration, but the Payload field
// is registered ONLY under `multiPractitioner` (Vilnius) — Šiauliai never
// references a practitioner and the column stays null on all its rows.
const profile = resolveProfile()

// Service options are Vilnius-only in the admin; hidden, not removed, so both
// clinics keep one schema (as on `Services`).
const hiddenOffVilnius = profile.key !== 'vilnius'

/** Minutes between two "HH:MM" times. */
function minutesBetween(start: string, end: string): number {
  const toMinutes = (t: string) => {
    const [h, m] = t.split(':').map(Number)
    return h * 60 + m
  }
  return toMinutes(end) - toMinutes(start)
}

/** The id of a relationship value, which may or may not be populated. */
function relationId(value: unknown): unknown {
  return value && typeof value === 'object' ? (value as { id: unknown }).id : value
}

export const Bookings: CollectionConfig = {
  slug: 'bookings',
  labels: {
    singular: 'Rezervacija',
    plural: 'Rezervacijos',
  },
  admin: {
    useAsTitle: 'patientName',
    defaultColumns: ['patientName', 'service', 'date', 'timeSlot', 'status'],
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
      name: 'service',
      type: 'relationship',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      relationTo: 'services' as any,
      required: true,
      label: 'Paslauga',
    },
    // Which of the service's options was chosen ("2 nagai"). Like the patient
    // fields, a snapshot: the label, the price shown and the minutes reserved
    // stay as they were when an option is later edited in the admin.
    {
      name: 'serviceOption',
      type: 'text',
      label: 'Variantas',
      admin: {
        hidden: hiddenOffVilnius,
        components: { Field: '@/components/admin/ServiceOptionField#ServiceOptionField' },
      },
    },
    {
      name: 'serviceOptionPrice',
      type: 'text',
      label: 'Pacientui rodyta kaina',
      admin: {
        hidden: hiddenOffVilnius,
        readOnly: true,
        condition: (data) => Boolean(data?.serviceOptionPrice),
      },
    },
    {
      name: 'serviceOptionDuration',
      type: 'number',
      label: 'Varianto trukmė (min.)',
      admin: { hidden: true },
    },
    // Vilnius-only: which practitioner the booking is for. The column is
    // nullable (#15 invariant) — null on every Šiauliai row — but the form
    // requires it (#18), see `lib/bookingPractitioner.ts`. Registered only
    // under `multiPractitioner`, so Šiauliai's Bookings config is unchanged.
    ...(profile.multiPractitioner
      ? [
          {
            name: 'practitioner',
            type: 'relationship' as const,
            // 'practitioners' is also registered on Šiauliai (as review
            // targets, `reviews` flag), but this booking link stays
            // multiPractitioner-only. The generated CollectionSlug type omits
            // the slug until types are regenerated.
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            relationTo: 'practitioners' as any,
            label: 'Specialistas',
            filterOptions: { active: { equals: true } },
            defaultValue: ({ req }: { req: PayloadRequest }) => defaultBookingPractitioner(req),
            validate: (
              value: unknown,
              { operation, req }: { operation?: string; req: PayloadRequest },
            ) => validateBookingPractitioner(value, { operation, hasUser: Boolean(req.user) }),
            admin: {
              description: 'Privaloma. Rezervacija užima šio specialisto laiką internetinėje registracijoje.',
            },
          },
        ]
      : []),
    // Vilnius-only: the client this booking belongs to (#24). Optional/nullable
    // (#15 invariant) — null on every Šiauliai row. Registered only under
    // `profile.clients`, so Šiauliai's Bookings config is unchanged. The
    // patient* fields below stay a FROZEN snapshot as entered; this relation is
    // the directory link, never a live source for them.
    ...(profile.clients
      ? [
          {
            name: 'client',
            type: 'relationship' as const,
            // 'clients' is a Vilnius-only collection; the generated
            // CollectionSlug type (built under siauliai) omits it.
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            relationTo: 'clients' as any,
            label: 'Pacientas (katalogas)',
            admin: {
              // Custom find-or-create picker (ticket #24 / T8) replaces the
              // native relationship dropdown, which searches only the title and
              // so cannot honour the directory's phone-as-dedup-key. The picker
              // links an existing client (auto-filling the editable patient
              // snapshot) or creates one inline; linking stays optional. Absent
              // under siauliai (this whole field is profile.clients-gated).
              components: {
                Field: '@/components/admin/ClientPicker#ClientPicker',
              },
            },
          },
        ]
      : []),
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
    {
      name: 'timeSlot',
      type: 'text',
      required: true,
      label: 'Laikas',
      admin: {
        description: 'Pradžios laikas, pvz. "14:00"',
      },
    },
    {
      name: 'endTime',
      type: 'text',
      label: 'Pabaigos laikas',
      admin: {
        description: 'Pabaigos laikas (apskaičiuojamas automatiškai)',
        readOnly: true,
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      // User-aware default: a staff member creating a booking in the admin gets
      // `confirmed` pre-selected (a booking she enters herself needs no
      // approval); the public online path passes `status: 'pending'` explicitly
      // so this only affects admin-create UX. Overridable to pending at create
      // (ticket #18). The beforeChange hook makes the staff default
      // deterministic regardless of how the form seeds its value.
      defaultValue: ({ user }) => (user ? 'confirmed' : 'pending'),
      label: 'Statusas',
      options: [
        { label: 'Laukiama', value: 'pending' },
        { label: 'Patvirtinta', value: 'confirmed' },
        { label: 'Atmesta', value: 'rejected' },
        { label: 'Atšaukta', value: 'cancelled' },
      ],
      // Editable on CREATE, locked on EDIT. Field access `update: false` renders
      // status read-only on the admin edit view and blocks authenticated API
      // writes, so post-create transitions go ONLY through the audited
      // confirm/reject/cancel actions (which use the local API, overrideAccess
      // defaults true, and so still update status). Create is governed by
      // `create` access (default allow), so staff may pick a status at create.
      access: {
        update: () => false,
      },
      admin: {
        description:
          'Laukiama — nauja rezervacija, laukianti administratoriaus veiksmo. ' +
          'Patvirtinta — pacientas gavo patvirtinimą; laikas užimtas grafike. ' +
          'Atmesta — atsakyta neigiamai prieš patvirtinimą. ' +
          'Atšaukta — rezervacija nutraukta po patvirtinimo.',
        components: {
          Cell: '@/components/admin/BookingStatusCell#BookingStatusCell',
        },
      },
    },
    // Backend-derived origin (ticket #18). The online `createBooking` path sets
    // 'online' explicitly; every other create (the admin create form) is a
    // manual staff booking, stamped 'staff' by the beforeChange hook. Never
    // user-ticked (readOnly), never inferred from status. Nullable with no
    // default, so existing Šiauliai rows stay NULL until next written.
    {
      name: 'source',
      type: 'select',
      label: 'Šaltinis',
      options: [
        { label: 'Internetu (pacientas)', value: 'online' },
        { label: 'Registratūra (personalas)', value: 'staff' },
      ],
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Automatiškai nustatoma: internetu — pacientas, registratūra — personalas.',
      },
    },
    // Optional per-booking duration override in minutes (ticket #18). The
    // manual-booking escape hatch for a walk-in that runs long or a quick
    // follow-up. `endTime` is computed from
    // `durationOverride ?? serviceOptionDuration ?? service.duration`.
    // Null on every online/Šiauliai row, so inert there.
    {
      name: 'durationOverride',
      type: 'number',
      label: 'Trukmės perrašymas (min.)',
      min: 1,
      admin: {
        description: 'Neprivaloma. Jei nurodyta, pakeičia paslaugos standartinę trukmę.',
      },
    },
    {
      name: 'rejectionReason',
      type: 'text',
      label: 'Atmetimo priežastis',
      admin: {
        condition: (data) => data?.status === 'rejected',
        description: 'Privaloma, kai statusas "Atmesta"',
      },
    },
    {
      name: 'cancellationReason',
      type: 'text',
      label: 'Atšaukimo priežastis',
      admin: {
        condition: (data) => data?.status === 'cancelled',
        description: 'Privaloma, kai statusas "Atšaukta"',
      },
    },
    {
      name: 'patientName',
      type: 'text',
      required: true,
      label: 'Paciento vardas',
    },
    {
      name: 'patientPhone',
      type: 'text',
      label: 'Paciento telefonas',
    },
    {
      name: 'patientEmail',
      type: 'email',
      label: 'Paciento el. paštas',
    },
    {
      name: 'patientNotes',
      type: 'textarea',
      label: 'Paciento pastabos',
    },
    {
      name: 'reminderSent',
      type: 'checkbox',
      defaultValue: false,
      label: 'Priminimas išsiųstas',
      admin: {
        readOnly: true,
      },
    },
    // SMS confirm/cancel (map #14 / SMS phase). Vilnius-only: registered ONLY
    // under `profile.sms`, so Šiauliai's admin is unchanged. The DB columns are
    // added on BOTH clinics by the shared migration (nullable, #15 invariant) and
    // stay NULL on every Šiauliai row.
    //  - `smsActionToken`: unguessable token behind the reminder SMS's
    //    confirm/cancel link. Written by `sendReminders` when the SMS goes out.
    //  - `patientConfirmedAt`: stamped when the patient taps Patvirtinti on the
    //    link page — an attendance acknowledgement on an already-confirmed
    //    booking; no status change.
    ...(profile.sms
      ? [
          {
            name: 'smsActionToken',
            type: 'text' as const,
            label: 'SMS patvirtinimo žetonas',
            admin: {
              readOnly: true,
              hidden: true,
            },
          },
          {
            name: 'patientConfirmedAt',
            type: 'date' as const,
            label: 'Pacientas patvirtino atvykimą (SMS)',
            admin: {
              readOnly: true,
              position: 'sidebar' as const,
              date: { pickerAppearance: 'dayAndTime' as const },
            },
          },
        ]
      : []),
    {
      name: 'gdprConsent',
      type: 'checkbox',
      required: true,
      label: 'Sutinka su duomenų tvarkymu (BDAR)',
    },
    // Passive, non-blocking advisory shown on the manual create form. Flags ONLY
    // a genuine double-book (overlap with an existing booking for the same
    // practitioner); silent on outside-schedule / inside-time-off. Never blocks
    // Save (ticket #18).
    {
      name: 'overlapWarning',
      type: 'ui',
      label: ' ',
      admin: {
        components: {
          Field: '@/components/admin/BookingOverlapWarning#BookingOverlapWarning',
        },
      },
    },
    {
      name: 'bookingActions',
      type: 'ui',
      label: 'Veiksmai',
      admin: {
        components: {
          Field: '@/components/admin/BookingActions#BookingActionsAfterFields',
        },
      },
    },
  ],
  hooks: {
    // Manual-booking origin / status / consent is derived in beforeValidate (not
    // beforeChange) so the corrected data is seen by field validation — in
    // particular the required `gdprConsent` checkbox, which is auto-set for staff
    // and would otherwise fail validation before beforeChange could run.
    beforeValidate: [
      ({ data, operation, req }) => {
        if (!data || operation !== 'create') return data
        // Backend-derived source: 'online' only when the createBooking path set
        // it; otherwise this is an admin/staff create. Gated to create so the
        // audited confirm/reject/cancel updates never re-derive it.
        data.source = deriveBookingSource(data.source)
        if (data.source === 'staff') {
          // Default confirmed (overridable to pending by an authenticated staff
          // member); practitioner attests offline consent.
          data.status = resolveStaffStatus(data.status, Boolean(req?.user))
          data.gdprConsent = true
        }
        return data
      },
    ],
    beforeChange: [
      async ({ data, req, operation, originalDoc }) => {
        // --- endTime = start + (durationOverride ?? option ?? service.duration) ---
        if (data.timeSlot && data.service) {
          const serviceId = relationId(data.service) as string | number
          try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const service = await req.payload.findByID({ collection: 'services' as any, id: serviceId })
            // Only when the choice itself changed, so confirming or moving a
            // booking keeps the price and minutes it was made with.
            const choiceChanged =
              operation === 'create' ||
              String(serviceId) !== String(relationId(originalDoc?.service)) ||
              (data.serviceOption ?? null) !== (originalDoc?.serviceOption ?? null)
            if (choiceChanged) {
              const option = findServiceOption(service, data.serviceOption)
              data.serviceOption = option?.label ?? null
              data.serviceOptionPrice = option ? formatFormPrice(option) : null
              data.serviceOptionDuration = option?.duration ?? null
            }
            // A booking keeps the length it was made with, even when the
            // service's duration is changed later. Only a new choice or a new
            // override works it out again.
            const keepsLength =
              !choiceChanged &&
              (data.durationOverride === undefined ||
                (data.durationOverride ?? null) === (originalDoc?.durationOverride ?? null)) &&
              originalDoc?.timeSlot &&
              originalDoc?.endTime
            const duration = keepsLength
              ? minutesBetween(originalDoc.timeSlot, originalDoc.endTime)
              : (data.durationOverride as number | null | undefined) ??
              (data.serviceOptionDuration as number | null | undefined) ??
              (service?.duration as number | undefined)
            if (duration) {
              const [hours, minutes] = (data.timeSlot as string).split(':').map(Number)
              const totalMinutes = hours * 60 + minutes + duration
              const endHours = Math.floor(totalMinutes / 60)
              const endMins = totalMinutes % 60
              data.endTime = `${String(endHours).padStart(2, '0')}:${String(endMins).padStart(2, '0')}`
            }
          } catch {
            // service lookup failed — endTime will remain unset
          }
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, operation, req }) => {
        // Create-time notifications for staff bookings (ticket #18):
        //  - the owner self-alert is SUPPRESSED by construction — this hook
        //    never sends `new-booking-alert` (the creator already knows); the
        //    online owner alert stays in `createBooking`.
        //  - the patient gets `booking-confirmed` only when the staff booking is
        //    created confirmed AND has an email.
        if (operation !== 'create') return
        if (!shouldSendPatientConfirmation({ source: doc.source, status: doc.status, patientEmail: doc.patientEmail })) {
          return
        }
        try {
          const serviceId = typeof doc.service === 'object' ? doc.service?.id : doc.service
          const service = serviceId
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ? await req.payload.findByID({ collection: 'services' as any, id: serviceId })
            : null
          const settings = await req.payload.findGlobal({ slug: 'clinic-settings' })
          void sendEmail('booking-confirmed', doc.patientEmail as string, {
            patientName: (doc.patientName as string) ?? '',
            serviceName: withOptionLabel((service?.name as string) ?? '', doc.serviceOption),
            date: formatDateLT(doc.date as string),
            time: doc.timeSlot as string,
            clinicPhone: settings.phone,
          })
        } catch {
          // Notification set-up failed — must never break the booking write.
        }
      },
    ],
  },
}
