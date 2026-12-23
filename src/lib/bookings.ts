import type { Payload } from 'payload'
import { getAvailability } from './availability'
import { findOrCreateClientForBooking } from './clients'
import { formatDateLT } from './format'
import { sendEmail } from './notifications/email'
import { resolveProfile, type ClinicProfile } from './profile'
import { findServiceOption, serviceOptions, withOptionLabel } from './serviceOptions'

export interface CreateBookingInput {
  serviceSlug: string
  /** The chosen option's label; required when the service has options. */
  serviceOption?: string | null
  date: string         // YYYY-MM-DD
  timeSlot: string     // HH:MM  e.g. "10:00"
  patientName: string
  patientPhone: string
  patientEmail: string
  patientNotes?: string
  gdprConsent: boolean
  // Grafikas mode (Vilnius): which practitioner the booking is for. Ignored
  // under siauliai (no practitioner field / single shared resource).
  practitioner?: string | number | null
}

export type CreateBookingResult =
  | { booking: { id: string | number; date: string; timeSlot: string; serviceName: string } }
  | { error: string; status: 400 | 404 | 409 }

export async function createBooking(
  payload: Payload,
  input: CreateBookingInput,
  // Threaded for the profile-driven booking path (client find-or-create in
  // ticket #24, etc.). In T1 it is passed straight through to the availability
  // re-check so the race guard runs under the same profile; no behavioural
  // branch is added, so `siauliai` (the default) is unchanged.
  profile: ClinicProfile = resolveProfile(),
  now: Date = new Date(),
): Promise<CreateBookingResult> {
  const {
    serviceSlug, date, timeSlot,
    patientName, patientPhone, patientEmail,
    patientNotes, gdprConsent, practitioner,
  } = input

  // --- Validation ---
  if (!gdprConsent) return { error: 'GDPR consent is required', status: 400 }
  if (!patientName.trim()) return { error: 'patientName is required', status: 400 }
  if (!patientPhone.trim() && !patientEmail.trim()) return { error: 'patientPhone or patientEmail is required', status: 400 }

  // --- Fetch service ---
  const serviceResult = await payload.find({
    collection: 'services',
    where: { slug: { equals: serviceSlug }, active: { equals: true } },
    limit: 1,
  })
  if (serviceResult.totalDocs === 0) return { error: 'Service not found', status: 404 }
  const service = serviceResult.docs[0]
  const option = findServiceOption(service, input.serviceOption)
  // Also catches a page opened before the options were added or renamed. The
  // form shows this message to the patient.
  if (!option && (input.serviceOption || serviceOptions(service).length > 0)) {
    return {
      error: 'Šios paslaugos kainos ką tik pasikeitė. Atnaujinkite puslapį ir pasirinkite iš naujo.',
      status: 400,
    }
  }
  const serviceName = withOptionLabel(service.name, option?.label)

  // --- Re-check availability (race condition guard) ---
  // Also what refuses a time that has already passed: getAvailability leaves
  // started slots out. Staff bookings don't come through here, so they still
  // take any time.
  // In grafikas mode the re-check must target the same practitioner, so the
  // guard runs against that practitioner's own schedule and bookings.
  const availability = await getAvailability(
    payload,
    date,
    serviceSlug,
    profile,
    practitioner ?? null,
    now,
    option?.label ?? null,
  )
  if ('error' in availability) {
    return { error: availability.error, status: availability.status as 400 | 404 }
  }
  const slot = availability.slots.find((s) => s.time === timeSlot)
  if (!slot?.available) {
    return { error: 'This time slot is no longer available', status: 409 }
  }

  // --- Find-or-create the directory client (Vilnius only, #24) ---
  // Gated on `profile.clients`: under siauliai the clients collection is
  // unregistered and this is skipped entirely, so the siauliai path below is
  // byte-for-byte unchanged (no `client` key written). The booking keeps its own
  // frozen patient* snapshot; linking never mutates the matched client.
  const clientData = profile.clients
    ? await (async () => {
        const clientId = await findOrCreateClientForBooking(payload, {
          name: patientName,
          phone: patientPhone,
          email: patientEmail,
        })
        return clientId != null ? { client: clientId } : {}
      })()
    : {}

  // --- Create booking ---
  // `practitioner` is a Vilnius-only field (registered under multiPractitioner);
  // only write it on a clinic that has it, so the siauliai create is unchanged.
  const practitionerData =
    profile.multiPractitioner && practitioner != null ? { practitioner } : {}
  const booking = await payload.create({
    collection: 'bookings',
    data: {
      service: service.id,
      // The Bookings hook adds the option's price and minutes from the service.
      ...(option ? { serviceOption: option.label } : {}),
      date,
      timeSlot,
      // Backend-derived origin (ticket #18). The online widget path is the only
      // one that stamps 'online'; the Bookings beforeChange hook treats every
      // other create as 'staff'. Keeps the online path pending + unchanged.
      source: 'online',
      status: 'pending',
      patientName: patientName.trim(),
      patientPhone: patientPhone.trim(),
      patientEmail: patientEmail.trim(),
      patientNotes: patientNotes?.trim() ?? undefined,
      gdprConsent: true,
      reminderSent: false,
      ...practitionerData,
      ...clientData,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any,
  })

  // --- Fetch clinic settings for notifications ---
  const settings = await payload.findGlobal({ slug: 'clinic-settings' })
  const formattedDate = formatDateLT(date)

  // Fire-and-forget: errors caught inside sendEmail, never throw
  if (patientEmail.trim()) void sendEmail('booking-received', patientEmail, {
    patientName,
    serviceName,
    date: formattedDate,
    time: timeSlot,
    clinicPhone: settings.phone,
  })

  for (const recipient of settings.notificationEmails) {
    void sendEmail('new-booking-alert', recipient.email, {
      patientName,
      patientPhone,
      patientEmail,
      serviceName,
      date: formattedDate,
      time: timeSlot,
      patientNotes,
    })
  }

  return {
    booking: {
      id: booking.id,
      date,
      timeSlot,
      serviceName,
    },
  }
}

