import { createHmac, timingSafeEqual } from 'node:crypto'

/** Preview draft-mode tokens — short TTL, path-bound HMAC (not the raw PREVIEW_SECRET). */

export const PREVIEW_TOKEN_TTL_MS = 60 * 60 * 1000 // 1h

function hmac(secret: string, payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

function safeEqualStr(a: string, b: string): boolean {
  const ba = Buffer.from(a)
  const bb = Buffer.from(b)
  if (ba.length !== bb.length) return false
  return timingSafeEqual(ba, bb)
}

/** `expMs.sig` bound to exact `path` query value (incl. ?site=). */
export function signPreviewToken(
  path: string,
  secret: string,
  now = Date.now(),
  ttlMs = PREVIEW_TOKEN_TTL_MS,
): string {
  const exp = String(now + ttlMs)
  const sig = hmac(secret, `${exp}.${path}`)
  return `${exp}.${sig}`
}

export function verifyPreviewToken(
  token: string,
  path: string,
  secret: string,
  now = Date.now(),
): boolean {
  const dot = token.indexOf('.')
  if (dot <= 0) return false
  const exp = token.slice(0, dot)
  const sig = token.slice(dot + 1)
  if (!/^\d+$/.test(exp) || !sig) return false
  const expMs = Number(exp)
  if (!Number.isFinite(expMs) || expMs < now) return false
  const expected = hmac(secret, `${exp}.${path}`)
  return safeEqualStr(sig, expected)
}
