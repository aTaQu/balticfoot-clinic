import type { PayloadRequest } from 'payload'

/**
 * The Specialistas on a Vilnius booking (`bookings.practitioner`, registered only
 * under `multiPractitioner`). Availability there counts one Specialistas'
 * bookings, so a booking without one blocks nobody's time and the public site
 * keeps offering its slot. #18 therefore requires the field on the manual form
 * and fills it in for a team of one.
 */

export const PRACTITIONER_REQUIRED_MESSAGE =
  'Pasirinkite specialistą — be jo rezervacija neužima laiko internetinėje registracijoje.'

/** The only active Specialistas' id, or undefined when there are none or several. */
export async function defaultBookingPractitioner(
  req: PayloadRequest,
): Promise<string | number | undefined> {
  const { docs } = await req.payload.find({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    collection: 'practitioners' as any,
    where: { active: { equals: true } },
    limit: 2,
    depth: 0,
    req,
  })
  return docs.length === 1 ? docs[0].id : undefined
}

/**
 * Required on every create, and whenever a logged-in user saves the form. System
 * updates (confirm/reject/cancel, reminders) run without a user and are let
 * through, so a booking whose Specialistas is missing can still be cancelled.
 *
 * A validator and not `required: true`: that would make the column NOT NULL in
 * the Vilnius schema, while the shared migrations keep it nullable (#15).
 */
export function validateBookingPractitioner(
  value: unknown,
  { operation, hasUser }: { operation?: string; hasUser: boolean },
): true | string {
  if (value != null && value !== '') return true
  return operation === 'create' || hasUser ? PRACTITIONER_REQUIRED_MESSAGE : true
}
