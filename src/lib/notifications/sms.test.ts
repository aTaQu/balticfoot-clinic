import { afterEach, describe, expect, it, vi } from 'vitest'
import { profiles } from '../profile'
import { generateActionToken } from '../patientBookingReply'
import { sendSms } from './sms'
import { buildReminderSms } from './sms-templates'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

const stubBrevo = (status: number) => {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response('{}', { status }))
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('BREVO_API_KEY', 'test')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  return fetchMock
}

describe('sendSms', () => {
  it('sends a unicode message to the international number', async () => {
    const fetchMock = stubBrevo(201)
    expect(await sendSms('8 600 12345', 'vizitą')).toBe(true)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.brevo.com/v3/transactionalSMS/send')
    expect(JSON.parse(init.body as string)).toMatchObject({
      recipient: '37060012345',
      content: 'vizitą',
      sender: 'PODOTORIUM',
      unicodeEnabled: true,
    })
  })

  it('reports a refusal instead of throwing', async () => {
    stubBrevo(402)
    expect(await sendSms('+37060012345', 'x')).toBe(false)
  })

  it('reports a missing key without calling Brevo', async () => {
    const fetchMock = stubBrevo(201)
    vi.stubEnv('BREVO_API_KEY', '')
    expect(await sendSms('+37060012345', 'x')).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('buildReminderSms', () => {
  it('fits in two billed segments', () => {
    const { brandName, siteUrl } = profiles.vilnius.site
    const text = buildReminderSms({
      brandName,
      date: '2027-01-18',
      time: '10:00',
      link: `${siteUrl}/v/${generateActionToken()}`,
    })
    expect(text).toContain('PODOTORIUM: primename apie vizitą 2027-01-18 10:00.')
    expect(text.length).toBeLessThanOrEqual(134)
  })
})
