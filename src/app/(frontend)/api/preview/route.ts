import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'

import { verifyPreviewToken } from '@/lib/preview-token'

function unauthorized() {
  return new NextResponse('Unauthorized', {
    status: 401,
    headers: { 'Referrer-Policy': 'no-referrer' },
  })
}

export async function GET(request: NextRequest) {
  const secret = process.env.PREVIEW_SECRET
  const isDev = process.env.NODE_ENV === 'development'
  const token = request.nextUrl.searchParams.get('token')
  // Legacy `secret=` accepted briefly only in development (local bookmarks).
  const legacySecret = request.nextUrl.searchParams.get('secret')

  const path = request.nextUrl.searchParams.get('path')

  if (!path || !path.startsWith('/') || path.startsWith('//')) {
    return new NextResponse('Invalid path', {
      status: 400,
      headers: { 'Referrer-Policy': 'no-referrer' },
    })
  }

  if (secret) {
    const tokenOk = typeof token === 'string' && verifyPreviewToken(token, path, secret)
    const legacyOk = isDev && typeof legacySecret === 'string' && legacySecret === secret
    if (!tokenOk && !legacyOk) return unauthorized()
  } else if (!isDev) {
    return new NextResponse('Preview not configured', {
      status: 503,
      headers: { 'Referrer-Policy': 'no-referrer' },
    })
  }

  const dm = await draftMode()
  dm.enable()
  redirect(path)
}
