import { describe, expect, it } from 'vitest'

import { signPreviewToken, verifyPreviewToken } from '@/lib/preview-token'

describe('preview-token', () => {
  const secret = 'x'.repeat(32)
  const path = '/aktuality/foo?site=nanebi'

  it('signs and verifies path-bound token', () => {
    const token = signPreviewToken(path, secret, 1_000_000)
    expect(verifyPreviewToken(token, path, secret, 1_000_000)).toBe(true)
  })

  it('rejects wrong path, expired, or tampered token', () => {
    const token = signPreviewToken(path, secret, 1_000_000)
    expect(verifyPreviewToken(token, '/other', secret, 1_000_000)).toBe(false)
    expect(verifyPreviewToken(token, path, secret, 1_000_000 + 3_600_001)).toBe(false)
    expect(verifyPreviewToken(token + 'x', path, secret, 1_000_000)).toBe(false)
    expect(verifyPreviewToken('nope', path, secret, 1_000_000)).toBe(false)
  })
})
