import { matchClientForBooking, type ClientRecord, type SubmittedPatient } from './clients'

/**
 * Pure logic behind the manual-booking client picker (map #14 / ticket #24 / T8).
 *
 * The picker itself is a thin admin component (`ClientPicker.tsx`); everything
 * that *decides* — whether the typed details may be created as a client, and
 * whether they collide with an existing record — lives here as a pure function
 * so it is unit-testable without booting Payload or rendering React, exactly the
 * `bookingOverlap.ts` + `BookingOverlapWarning.tsx` split T7 used.
 *
 * It reuses the directory matcher (`src/lib/clients.ts`) outright: the duplicate
 * hint is `matchClientForBooking` (phone-first dedup, per #19), the same rule the
 * online find-or-create path uses, so the staff picker and the online path agree
 * on what "the same client" means.
 */

export interface InlineCreateEvaluation {
  /**
   * Whether the typed details are sufficient to create a client record: a name
   * AND at least one contact (phone or email). Mirrors the Clients collection's
   * required `name` + the "≥1 contact" validation, so the picker never offers a
   * create the collection would reject.
   */
  canCreate: boolean
  /**
   * An existing client whose phone or email EXACTLY dedup-matches the typed
   * details (phone first, then email — `matchClientForBooking`). This drives the
   * non-blocking "possible duplicate" hint. Null when there is no exact match.
   * It NEVER blocks creation — staff judgement decides (same-name duplicates are
   * allowed by #19; a shared phone is only a hint, not a bar).
   */
  duplicate: ClientRecord | null
}

/**
 * Evaluate a would-be inline client create against the current directory.
 *
 * `duplicate` is computed independently of `canCreate` so the hint can surface
 * as soon as a matching phone/email is typed; `matchClientForBooking` keys only
 * on phone/email (name is lookup-only), so a details object with no contact
 * yields no duplicate and `canCreate` false.
 */
export function evaluateInlineCreate(
  details: SubmittedPatient,
  directory: ClientRecord[],
): InlineCreateEvaluation {
  const name = (details.name ?? '').trim()
  const phone = (details.phone ?? '').trim()
  const email = (details.email ?? '').trim()

  const canCreate = Boolean(name) && Boolean(phone || email)
  const duplicate = matchClientForBooking({ name, phone, email }, directory)

  return { canCreate, duplicate }
}
