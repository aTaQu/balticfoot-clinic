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

export type EmailData =
  | BookingEmailData
  | BookingRejectedEmailData
  | BookingCancelledEmailData
  | NewBookingAlertEmailData
  | BookingCancelledAlertEmailData
  | ContactEnquiryAlertEmailData
  | NewReviewAlertEmailData
  | ReviewPublishedEmailData
