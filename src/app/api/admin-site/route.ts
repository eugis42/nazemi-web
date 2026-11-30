import { NextResponse } from 'next/server'

import { getPayloadClient } from '@/lib/frontend'
import { ADMIN_SITE_COOKIE, MAIN_SITE_SLUG } from '@/lib/site-context'

export async function POST(request: Request) {
  const payload = await getPayloadClient()
  const { user } = await payload.auth({ headers: request.headers })
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = (await request.json().catch(() => ({}))) as { siteSlug?: string }
  const response = NextResponse.json({ ok: true })

  const secure = (process.env.NEXT_PUBLIC_SERVER_URL || '').startsWith('https://')
  // httpOnly false: admin client components read `document.cookie` (site picker UX).
  // Auth gate above stops anonymous CSRF; Secure when public URL is https.
  response.cookies.set(ADMIN_SITE_COOKIE, body.siteSlug || MAIN_SITE_SLUG, {
    httpOnly: false,
    maxAge: 60 * 60 * 24 * 365,
    path: '/',
    sameSite: 'lax',
    secure,
  })

  return response
}
