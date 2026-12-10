import { createHmac, timingSafeEqual } from 'crypto'

/**
 * Messente webhook signature verification (map #14 / SMS phase).
 *
 * Messente signs every inbound (mobile-originated) webhook request with an
 * HMAC and puts the result in the `X-Messente-Signature` header. Per Messente's
 * api-setup/security docs the formula is:
 *
 *   HMAC_SHA256("$shared_secret", "$http_request_body")
 *
 * where `$shared_secret` is the Inbound Number's Shared Secret (from the
 * Developers → Inbound Numbers view) — distinct from the HTTP API key password
 * used for delivery reports. The header value is the lowercase hex digest (the
 * docs' example `9a398f…b3d` is 64 hex chars = the 32-byte SHA-256 digest).
 *
 * This module is pure (no env, no Payload) so it is unit-testable in isolation.
 */

/**
 * Verify an inbound Messente webhook signature.
 *
 * @param rawBody  the EXACT raw request body bytes as received (do not
 *                 re-serialize parsed JSON — key order/whitespace would differ
 *                 and the HMAC would not match).
 * @param header   the `X-Messente-Signature` header value.
 * @param secret   the Inbound Number Shared Secret.
 */
export function verifyMessenteSignature(
  rawBody: string,
  header: string | null | undefined,
  secret: string | null | undefined,
): boolean {
  if (!rawBody || !header || !secret) return false
  const expected = createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex')
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(header.trim().toLowerCase(), 'utf8')
  // Length check first: timingSafeEqual throws on a length mismatch.
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

/** The JSON shape Messente POSTs to an Inbound Number Callback URL. */
export interface MessenteInboundMessage {
  msg_id: string
  sub_msg_id: string
  channel: string
  /** Our virtual/inbound number that received the reply. */
  recipient: string
  /** ISO-8601 timestamp. */
  time: string
  /** The reply text the patient sent. */
  text: string
  /** The patient's phone number, E.164 with a leading `+`. */
  sender: string
}
