/**
 * Smoke test — run with:
 *   npx tsx src/lib/notifications/smoke-test.ts
 *
 * Verifies all templates render to HTML without errors. No API keys required.
 */
import { render } from '@react-email/render'
import { BookingReceivedEmail } from './templates/BookingReceivedEmail'
import { BookingConfirmedEmail } from './templates/BookingConfirmedEmail'
import { BookingRejectedEmail } from './templates/BookingRejectedEmail'
import { BookingCancelledEmail } from './templates/BookingCancelledEmail'
import { BookingReminderEmail } from './templates/BookingReminderEmail'
import { NewBookingAlertEmail } from './templates/NewBookingAlertEmail'
import { BookingCancelledAlertEmail } from './templates/BookingCancelledAlertEmail'
import { NewReviewAlertEmail } from './templates/NewReviewAlertEmail'
import { ReviewPublishedEmail } from './templates/ReviewPublishedEmail'
import { GiftVoucherOrderEmail } from './templates/GiftVoucherOrderEmail'
import { GiftVoucherOrderAlertEmail } from './templates/GiftVoucherOrderAlertEmail'
import { GiftVoucherCouponEmail } from './templates/GiftVoucherCouponEmail'
import { GiftVoucherWithdrawalEmail } from './templates/GiftVoucherWithdrawalEmail'
import { GiftVoucherWithdrawalAlertEmail } from './templates/GiftVoucherWithdrawalAlertEmail'

const BASE = {
  patientName: 'Jonas Jonaitis',
  serviceName: 'Įaugusio nago gydymas',
  date: '2026 m. balandžio 15 d.',
  time: '14:00',
  clinicPhone: '+370 699 80980',
}

const [r0, r1, r2, r3, r4, r5, r6, r7, r8, r9, r10, r11, r12, r13] = await Promise.all([
  render(BookingReceivedEmail(BASE)),
  render(BookingConfirmedEmail(BASE)),
  render(BookingRejectedEmail({ ...BASE, rejectionReason: 'Pasirinktas laikas užimtas.' })),
  render(BookingCancelledEmail({ ...BASE, cancellationReason: 'Veneta serga, kabinetas uždarytas.' })),
  render(BookingReminderEmail(BASE)),
  render(NewBookingAlertEmail({ ...BASE, patientPhone: '+370 600 00001', patientEmail: 'jonas@example.com', patientNotes: 'Kairys didysis pirštas.' })),
  render(BookingCancelledAlertEmail({ patientName: BASE.patientName, serviceName: BASE.serviceName, date: BASE.date, time: BASE.time, cancellationReason: 'Veneta serga, kabinetas uždarytas.' })),
  render(NewReviewAlertEmail({ practitionerName: 'Lina Bagarauskienė', reviewerName: 'Rūta Ž.', text: 'Labai rūpestinga specialistė, viską aiškiai paaiškino.', adminUrl: 'https://www.podologija-siauliai.lt/admin/collections/reviews/1' })),
  render(ReviewPublishedEmail({ reviewerFirstName: 'Rūta', practitionerName: 'Lina Bagarauskienė', text: 'Labai rūpestinga specialistė, viską aiškiai paaiškino.', withdrawalUrl: 'https://www.podologija-siauliai.lt/atsiliepimai/atsaukti-sutikima#token', clinicEmail: 'info@podologija-siauliai.lt' })),
  render(GiftVoucherOrderEmail({ number: 'PD-2099-001', amount: 60, recipientName: 'Rūta Žukauskienė', payee: 'Vardenė Pavardenė', iban: 'LT121000011101001000', reference: 'Dovanų kuponas PD-2099-001', paymentDueDate: '2099-01-12', withdrawalDate: '2099-01-19', withdrawalUrl: 'https://example.lt/dovanu-kuponai/atsisakyti', covers: 'podologijos paslaugoms', validUntil: '2099-06-30', terms: [] })),
  render(GiftVoucherOrderAlertEmail({ number: 'PD-2099-001', amount: 60, buyerName: 'Ieva', buyerEmail: 'ieva@example.lt', recipientName: 'Rūta Žukauskienė', adminUrl: 'https://example.lt/admin/collections/gift-vouchers/1' })),
  render(GiftVoucherCouponEmail({ number: 'PD-2099-001', amount: 60, buyerName: 'Ieva', recipientName: 'Rūta Žukauskienė', validUntil: '2099-06-30', clinicPhone: '+370 600 00001', bookingUrl: 'https://example.lt/rezervacija', withdrawal: { url: 'https://example.lt/dovanu-kuponai/atsisakyti', lastDay: '2099-01-19' } })),
  render(GiftVoucherWithdrawalEmail({ number: 'PD-2099-001', amount: 60, name: 'Ieva Ievaitė', date: '2099-01-10', time: '14:05', refundDueDate: '2099-01-24', byTransfer: true, recipientName: 'Rūta Žukauskienė', throughStaff: false, clinicEmail: 'info@example.lt' })),
  render(GiftVoucherWithdrawalAlertEmail({ number: 'PD-2099-001', amount: 60, name: 'Ieva Ievaitė', date: '2099-01-10', time: '14:05', refundDueDate: null, byTransfer: true, adminUrl: 'https://example.lt/admin/collections/gift-vouchers/1' })),
])

const templates = [
  { name: 'BookingReceivedEmail',      html: r0 },
  { name: 'BookingConfirmedEmail',      html: r1 },
  { name: 'BookingRejectedEmail',       html: r2 },
  { name: 'BookingCancelledEmail',      html: r3 },
  { name: 'BookingReminderEmail',       html: r4 },
  { name: 'NewBookingAlertEmail',       html: r5 },
  { name: 'BookingCancelledAlertEmail', html: r6 },
  { name: 'NewReviewAlertEmail',        html: r7 },
  { name: 'ReviewPublishedEmail',       html: r8 },
  { name: 'GiftVoucherOrderEmail',      html: r9 },
  { name: 'GiftVoucherOrderAlertEmail', html: r10 },
  { name: 'GiftVoucherCouponEmail',     html: r11 },
  { name: 'GiftVoucherWithdrawalEmail', html: r12 },
  { name: 'GiftVoucherWithdrawalAlertEmail', html: r13 },
]

let passed = true

console.log('\n── Email templates ─────────────────────────────────')
for (const { name, html } of templates) {
  const ok = typeof html === 'string' && html.includes('<!DOCTYPE html')
  console.log(`  ${ok ? '✓' : '✗'} ${name}  (${html.length} chars)`)
  if (!ok) passed = false
}

console.log(`\n${passed ? '✓ All checks passed' : '✗ Some checks failed'}\n`)
process.exit(passed ? 0 : 1)
