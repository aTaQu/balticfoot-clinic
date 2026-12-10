import { describe, it, expect } from 'vitest'
import { createHmac } from 'crypto'
import { verifyMessenteSignature } from './messente'

const SECRET = 'inbound-shared-secret'
const BODY = '{"msg_id":"x","text":"taip","sender":"+37060000000"}'

function sign(body: string, secret: string): string {
  return createHmac('sha256', secret).update(body, 'utf8').digest('hex')
}

describe('verifyMessenteSignature', () => {
  it('accepts a correct HMAC-SHA256 hex signature over the raw body', () => {
    expect(verifyMessenteSignature(BODY, sign(BODY, SECRET), SECRET)).toBe(true)
  })

  it('accepts an upper-cased header (we normalise case)', () => {
    expect(verifyMessenteSignature(BODY, sign(BODY, SECRET).toUpperCase(), SECRET)).toBe(true)
  })

  it('rejects a tampered body', () => {
    const sig = sign(BODY, SECRET)
    expect(verifyMessenteSignature(BODY + ' ', sig, SECRET)).toBe(false)
  })

  it('rejects a wrong secret', () => {
    expect(verifyMessenteSignature(BODY, sign(BODY, SECRET), 'wrong-secret')).toBe(false)
  })

  it('rejects a signature of a different payload', () => {
    const other = sign('{"text":"ne"}', SECRET)
    expect(verifyMessenteSignature(BODY, other, SECRET)).toBe(false)
  })

  it('rejects missing header, missing secret, empty body', () => {
    const sig = sign(BODY, SECRET)
    expect(verifyMessenteSignature(BODY, null, SECRET)).toBe(false)
    expect(verifyMessenteSignature(BODY, '', SECRET)).toBe(false)
    expect(verifyMessenteSignature(BODY, sig, null)).toBe(false)
    expect(verifyMessenteSignature(BODY, sig, '')).toBe(false)
    expect(verifyMessenteSignature('', sig, SECRET)).toBe(false)
  })

  it('rejects a length-mismatched header without throwing', () => {
    expect(verifyMessenteSignature(BODY, 'abc123', SECRET)).toBe(false)
  })
})
