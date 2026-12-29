import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import * as emailMod from './notifications/email'
import { applyPatientReply, findBookingByToken } from './patientBookingReply'
import { sendReminders } from './reminders'

vi.mock('./notifications/sms', () => ({ sendSms: vi.fn() }))
import { sendSms } from './notifications/sms'

/** The reminder SMS, from the cron to the patient's tap on the link. */

const DAY = '2099-06-02'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>

let payload: Payload
let service: number
let practitioner: number

const clear = () =>
  payload.delete({ collection: 'bookings', where: { patientName: { equals: 'Testas Priminimas' } } })
const add = (over: Row = {}): Promise<Row> =>
  payload.create({
    collection: 'bookings',
    data: {
      service,
      practitioner,
      date: DAY,
      timeSlot: '10:00',
      status: 'confirmed',
      patientName: 'Testas Priminimas',
      patientPhone: '+37060000124',
      patientEmail: 'priminimas@example.lt',
      gdprConsent: true,
      ...over,
    } as Row,
  } as never)
const reload = (id: number): Promise<Row> => payload.findByID({ collection: 'bookings', id, depth: 0 })

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  const first = async (collection: string) =>
    (await payload.find({ collection: collection as never, where: { active: { equals: true } } as never, limit: 1 }))
      .docs[0] as Row
  service = (await first('services')).id
  practitioner = (await first('practitioners')).id
})
beforeEach(async () => {
  await clear()
  vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(true)
  vi.mocked(sendSms).mockReset().mockResolvedValue(true)
})
afterEach(() => vi.restoreAllMocks())
afterAll(clear)

describe('SMS reminders', () => {
  it('sends a link that cancels exactly that booking', async () => {
    const { id } = await add()
    expect(await sendReminders(payload, DAY)).toEqual({ sent: 1, failed: 0 })
    expect(emailMod.sendEmail).not.toHaveBeenCalledWith('booking-reminder', expect.anything(), expect.anything())

    const [to, text] = vi.mocked(sendSms).mock.calls[0]
    expect(to).toBe('+37060000124')
    const token = text.match(/\/v\/([\w-]+)$/)![1]
    expect((await findBookingByToken(payload, token))?.id).toBe(id)
    expect((await reload(id)).reminderSent).toBe(true)

    expect((await applyPatientReply(payload, id, 'confirm')).outcome).toBe('acknowledged')
    expect((await reload(id)).patientConfirmedAt).toBeTruthy()
    expect((await applyPatientReply(payload, id, 'cancel')).outcome).toBe('cancelled')
    expect((await reload(id)).status).toBe('cancelled')
  })

  it('reaches a booking saved by the admin date picker, but not the next day', async () => {
    await add({ date: `${DAY}T12:00:00.000Z` })
    await add({ date: '2099-06-03', timeSlot: '11:00' })
    expect((await sendReminders(payload, DAY)).sent).toBe(1)
  })

  it('emails instead when Brevo refuses the SMS', async () => {
    vi.mocked(sendSms).mockResolvedValue(false)
    const { id } = await add()
    expect(await sendReminders(payload, DAY)).toEqual({ sent: 1, failed: 0 })
    expect(emailMod.sendEmail).toHaveBeenCalledWith('booking-reminder', 'priminimas@example.lt', expect.anything())
    expect((await reload(id)).reminderSent).toBe(true)
  })

  it('does not claim a reminder was sent when neither channel worked', async () => {
    vi.mocked(sendSms).mockResolvedValue(false)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { id } = await add({ patientEmail: null })
    expect(await sendReminders(payload, DAY)).toEqual({ sent: 0, failed: 1 })
    expect((await reload(id)).reminderSent).toBe(false)
  })
})
