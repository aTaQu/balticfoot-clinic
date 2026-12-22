import { render } from '@react-email/render'
import type { EmailTemplate, EmailData, EmailAttachment, BookingEmailData, BookingRejectedEmailData, BookingCancelledEmailData, NewBookingAlertEmailData, BookingCancelledAlertEmailData, ContactEnquiryAlertEmailData, NewReviewAlertEmailData, ReviewPublishedEmailData, GiftVoucherOrderEmailData, GiftVoucherOrderAlertEmailData, GiftVoucherCouponEmailData, GiftVoucherWithdrawalEmailData, GiftVoucherWithdrawalAlertEmailData } from './types'
import { BookingReceivedEmail } from './templates/BookingReceivedEmail'
import { BookingConfirmedEmail } from './templates/BookingConfirmedEmail'
import { BookingRejectedEmail } from './templates/BookingRejectedEmail'
import { BookingCancelledEmail } from './templates/BookingCancelledEmail'
import { BookingReminderEmail } from './templates/BookingReminderEmail'
import { NewBookingAlertEmail } from './templates/NewBookingAlertEmail'
import { BookingCancelledAlertEmail } from './templates/BookingCancelledAlertEmail'
import { ContactEnquiryAlertEmail } from './templates/ContactEnquiryAlertEmail'
import { NewReviewAlertEmail } from './templates/NewReviewAlertEmail'
import { ReviewPublishedEmail } from './templates/ReviewPublishedEmail'
import { GiftVoucherOrderEmail } from './templates/GiftVoucherOrderEmail'
import { GiftVoucherOrderAlertEmail } from './templates/GiftVoucherOrderAlertEmail'
import { GiftVoucherCouponEmail } from './templates/GiftVoucherCouponEmail'
import { GiftVoucherWithdrawalEmail } from './templates/GiftVoucherWithdrawalEmail'
import { GiftVoucherWithdrawalAlertEmail } from './templates/GiftVoucherWithdrawalAlertEmail'
import { resolveProfile } from '../profile'

/** `number`: the gift voucher the message is about, undefined for every other template. */
const subjects = (brand: string, number?: string): Record<EmailTemplate, string> => ({
  'booking-received':         `Vizito užklausa gauta — ${brand}`,
  'booking-confirmed':        `Vizitas patvirtintas — ${brand}`,
  'booking-rejected':         `Dėl jūsų vizito užklausos — ${brand}`,
  'booking-cancelled':        `Jūsų vizitas atšauktas — ${brand}`,
  'booking-reminder':         `Primename apie rytojaus vizitą — ${brand}`,
  'new-booking-alert':        'Nauja vizito užklausa',
  'booking-cancelled-alert':  'Vizitas atšauktas',
  'contact-enquiry-alert':    `Nauja žinutė — ${brand} kontaktų forma`,
  'new-review-alert':         `Naujas atsiliepimas — ${brand}`,
  'review-published':         `Jūsų atsiliepimas paskelbtas — ${brand}`,
  'gift-voucher-order':       `Dovanų kupono užsakymas ${number}`,
  'gift-voucher-order-alert': `Naujas dovanų kupono užsakymas ${number}`,
  'gift-voucher-coupon':      `Jūsų dovanų kuponas ${number}`,
  'gift-voucher-withdrawal':       `Gavome jūsų sutarties atsisakymą – ${number}`,
  'gift-voucher-withdrawal-alert': `Dovanų kupono ${number} atsisakyta`,
})

// Each template function is typed to its own data shape; callers pass the correct
// data type via the EmailData union — the registry avoids per-case type assertions.
const TEMPLATES: Record<EmailTemplate, (data: EmailData) => React.ReactElement> = {
  'booking-received':        (d) => BookingReceivedEmail(d as BookingEmailData),
  'booking-confirmed':       (d) => BookingConfirmedEmail(d as BookingEmailData),
  'booking-rejected':        (d) => BookingRejectedEmail(d as BookingRejectedEmailData),
  'booking-cancelled':       (d) => BookingCancelledEmail(d as BookingCancelledEmailData),
  'booking-reminder':        (d) => BookingReminderEmail(d as BookingEmailData),
  'new-booking-alert':       (d) => NewBookingAlertEmail(d as NewBookingAlertEmailData),
  'booking-cancelled-alert': (d) => BookingCancelledAlertEmail(d as BookingCancelledAlertEmailData),
  'contact-enquiry-alert':   (d) => ContactEnquiryAlertEmail(d as ContactEnquiryAlertEmailData),
  'new-review-alert':        (d) => NewReviewAlertEmail(d as NewReviewAlertEmailData),
  'review-published':        (d) => ReviewPublishedEmail(d as ReviewPublishedEmailData),
  'gift-voucher-order':       (d) => GiftVoucherOrderEmail(d as GiftVoucherOrderEmailData),
  'gift-voucher-order-alert': (d) => GiftVoucherOrderAlertEmail(d as GiftVoucherOrderAlertEmailData),
  'gift-voucher-coupon':      (d) => GiftVoucherCouponEmail(d as GiftVoucherCouponEmailData),
  'gift-voucher-withdrawal':       (d) => GiftVoucherWithdrawalEmail(d as GiftVoucherWithdrawalEmailData),
  'gift-voucher-withdrawal-alert': (d) => GiftVoucherWithdrawalAlertEmail(d as GiftVoucherWithdrawalAlertEmailData),
}

/** Whether the mail service accepted the message. Most callers ignore it: it never throws. */
export async function sendEmail(
  template: EmailTemplate,
  to: string,
  data: EmailData,
  attachments: EmailAttachment[] = [],
): Promise<boolean> {
  try {
    // Per-clinic sender (map #14): each clinic sends as itself. Under siauliai
    // this resolves to { 'Baltic Foot', info@podologija-siauliai.lt } — byte-for-byte
    // the previously hardcoded value, so the Šiauliai invariant holds.
    const { site } = resolveProfile()
    const html = await render(TEMPLATES[template](data))
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': process.env.BREVO_API_KEY ?? '',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: site.clinicName, email: site.senderEmail },
        to: [{ email: to }],
        subject: subjects(site.brandName, 'number' in data ? data.number : undefined)[template],
        htmlContent: html,
        ...(attachments.length > 0 && {
          attachment: attachments.map(({ name, content }) => ({ name, content: content.toString('base64') })),
        }),
      }),
      // Staff wait for some messages; a silent mail service must not hang their page.
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) {
      const body = await res.text()
      throw new Error(`Brevo ${res.status}: ${body}`)
    }
    return true
  } catch (err) {
    // Intentionally not rethrowing — notification failure must never break a booking transaction
    console.error(`[notifications] sendEmail failed (template=${template}, to=${to}):`, err)
    return false
  }
}
