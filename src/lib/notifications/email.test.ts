import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sendEmail } from './email'
import type { EmailData, EmailTemplate } from './types'

// One superset of every template's data; each template reads only its own keys.
const DATA = {
  patientName: 'Jonas', patientPhone: '+37060000001', patientEmail: 'jonas@example.com',
  serviceName: 'Konsultacija', date: '2099-01-05', time: '10:00', clinicPhone: '+37060000002',
  patientNotes: 'Pastaba', reason: 'Priežastis', rejectionReason: 'Priežastis',
  cancellationReason: 'Priežastis', name: 'Ona', phone: '+37060000003', email: 'ona@example.com',
  message: 'Žinutė', reviewerName: 'Ona P.', reviewerFirstName: 'Ona',
  practitionerName: 'Specialistė', text: 'Atsiliepimas', adminUrl: 'https://example.com/admin',
  withdrawalUrl: 'https://example.com/w', clinicEmail: 'info@example.com',
} as unknown as EmailData

const TEMPLATES: EmailTemplate[] = [
  'booking-received', 'booking-confirmed', 'booking-rejected', 'booking-cancelled',
  'booking-reminder', 'new-booking-alert', 'booking-cancelled-alert',
  'contact-enquiry-alert', 'new-review-alert', 'review-published',
]

async function sent(template: EmailTemplate) {
  const fetchMock = vi.fn(async (_url: string, _init: { body: string }) => new Response('{}'))
  vi.stubGlobal('fetch', fetchMock)
  await sendEmail(template, 'to@example.com', DATA)
  expect(fetchMock).toHaveBeenCalledOnce()
  return JSON.parse(fetchMock.mock.calls[0][1].body) as { subject: string; htmlContent: string }
}

describe('email branding per clinic', () => {
  beforeEach(() => vi.stubEnv('CLINIC_PROFILE', ''))
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it.each(TEMPLATES)('%s: Vilnius carries PODOTORIUM and no Šiauliai branding', async (template) => {
    vi.stubEnv('CLINIC_PROFILE', 'vilnius')
    const { subject, htmlContent } = await sent(template)
    expect(htmlContent).toContain('PODOTORIUM')
    expect(subject + htmlContent).not.toMatch(/Baltic Foot|Šiauli/)
  })

  it.each(TEMPLATES)('%s: Šiauliai stays Baltic Foot', async (template) => {
    const { subject, htmlContent } = await sent(template)
    expect(htmlContent).toContain('Baltic Foot')
    expect(subject + htmlContent).not.toMatch(/PODOTORIUM|Vilni/)
  })
})
