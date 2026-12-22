import type { TermsSection } from '../giftVoucherTerms'

export type EmailTemplate =
  | 'booking-received'
  | 'booking-confirmed'
  | 'booking-rejected'
  | 'booking-cancelled'
  | 'booking-reminder'
  | 'new-booking-alert'
  | 'booking-cancelled-alert'
  | 'contact-enquiry-alert'
  | 'new-review-alert'
  | 'review-published'
  | 'gift-voucher-order'
  | 'gift-voucher-order-alert'
  | 'gift-voucher-coupon'
  | 'gift-voucher-withdrawal'
  | 'gift-voucher-withdrawal-alert'

export interface BookingEmailData {
  patientName: string
  serviceName: string
  date: string        // formatted: "2026 m. balandžio 15 d."
  time: string        // "14:00"
  clinicPhone: string
}

export interface BookingRejectedEmailData extends BookingEmailData {
  rejectionReason: string
}

export interface BookingCancelledEmailData extends BookingEmailData {
  cancellationReason: string
}

export interface NewBookingAlertEmailData {
  patientName: string
  patientPhone: string
  patientEmail: string
  serviceName: string
  date: string
  time: string
  patientNotes?: string
}

export interface BookingCancelledAlertEmailData {
  patientName: string
  serviceName: string
  date: string
  time: string
  cancellationReason: string
}

export interface ContactEnquiryAlertEmailData {
  senderName: string
  phone?: string
  email?: string
  message: string
}

export interface NewReviewAlertEmailData {
  practitionerName: string
  /** Public form "Vardas P." — the alert carries no surname or email. */
  reviewerName: string
  text: string
  /** Direct link to the review in the admin. */
  adminUrl: string
}

export interface ReviewPublishedEmailData {
  /** Greeting only — the receipt carries no surname. */
  reviewerFirstName: string
  practitionerName: string
  /** The review as published, so the reviewer has a record of it. */
  text: string
  /** Single-use Sutikimo atšaukimas link; the raw token sits in the URL fragment. */
  withdrawalUrl: string
  /** Public clinic contact — the fallback if the link is lost or no longer works. */
  clinicEmail: string
}

/** Dates are calendar days, YYYY-MM-DD. */
export interface GiftVoucherOrderEmailData {
  number: string
  amount: number
  recipientName: string
  payee: string
  iban: string
  /** What the buyer writes as the purpose of the transfer. */
  reference: string
  paymentDueDate: string
  /** The last day the buyer can withdraw. */
  withdrawalDate: string
  withdrawalUrl: string
  covers: string
  validUntil: string
  /** The full terms and model withdrawal form: the buyer's copy to keep. */
  terms: TermsSection[]
}

export interface GiftVoucherOrderAlertEmailData {
  number: string
  amount: number
  buyerName: string
  buyerEmail: string
  recipientName: string
  /** Direct link to the coupon in the admin. */
  adminUrl: string
}

export interface GiftVoucherCouponEmailData {
  number: string
  amount: number
  buyerName: string | null
  recipientName: string
  validUntil: string
  clinicPhone: string
  bookingUrl: string
  /** Only while the buyer can still withdraw online. */
  withdrawal: { url: string; lastDay: string } | null
}

interface GiftVoucherWithdrawalData {
  number: string
  amount: number
  /** As given in the statement; may be empty when staff entered it. */
  name: string
  /** When it was received, Vilnius time: YYYY-MM-DD and HH:MM. */
  date: string
  time: string
  /** Null when nothing had been paid. */
  refundDueDate: string | null
  /** Paid by bank transfer, so it goes back to the same account. */
  byTransfer: boolean
}

export interface GiftVoucherWithdrawalEmailData extends GiftVoucherWithdrawalData {
  recipientName: string
  throughStaff: boolean
  clinicEmail: string
}

export interface GiftVoucherWithdrawalAlertEmailData extends GiftVoucherWithdrawalData {
  /** Direct link to the coupon in the admin. */
  adminUrl: string
}

export interface EmailAttachment {
  name: string
  content: Buffer
}

export type EmailData =
  | BookingEmailData
  | BookingRejectedEmailData
  | BookingCancelledEmailData
  | NewBookingAlertEmailData
  | BookingCancelledAlertEmailData
  | ContactEnquiryAlertEmailData
  | NewReviewAlertEmailData
  | ReviewPublishedEmailData
  | GiftVoucherOrderEmailData
  | GiftVoucherOrderAlertEmailData
  | GiftVoucherCouponEmailData
  | GiftVoucherWithdrawalEmailData
  | GiftVoucherWithdrawalAlertEmailData
