import type { CollectionConfig } from 'payload'
import { resolveProfile } from '../lib/profile'

// Per-clinic profile, resolved once at module load (map #14 / ticket #15).
// The `practitioner` relation below is a shared, nullable column (#15): its DB
// column exists on every clinic via the shared migration, but the Payload field
// is registered ONLY under `multiPractitioner` (Vilnius) — Šiauliai never
// references a practitioner and the column stays null on all its rows.
const profile = resolveProfile()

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
  fields: [
    {
      name: 'service',
      type: 'relationship',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      relationTo: 'services' as any,
      required: true,
      label: 'Paslauga',
    },
    // Vilnius-only: which practitioner the booking is for. Optional/nullable
    // (#15 invariant) — null on every Šiauliai row. Registered only under
    // `multiPractitioner`, so Šiauliai's Bookings config is unchanged.
    ...(profile.multiPractitioner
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
      defaultValue: 'pending',
      label: 'Statusas',
      options: [
        { label: 'Laukiama', value: 'pending' },
        { label: 'Patvirtinta', value: 'confirmed' },
        { label: 'Atmesta', value: 'rejected' },
        { label: 'Atšaukta', value: 'cancelled' },
      ],
      admin: {
        readOnly: true,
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
    {
      name: 'gdprConsent',
      type: 'checkbox',
      required: true,
      label: 'Sutinka su duomenų tvarkymu (BDAR)',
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
    beforeChange: [
      async ({ data, req }) => {
        if (data.timeSlot && data.service) {
          const serviceId = typeof data.service === 'object' ? data.service.id : data.service
          try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const service = await req.payload.findByID({ collection: 'services' as any, id: serviceId })
            if (service?.duration) {
              const [hours, minutes] = (data.timeSlot as string).split(':').map(Number)
              const totalMinutes = hours * 60 + minutes + (service.duration as number)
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
  },
}
