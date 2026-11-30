import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

import { FRONTEND_SITE_HEADER, MAIN_SITE_SLUG, PATHNAME_HEADER, siteSlugFromHost } from '@/lib/site-context'
import { SEARCH_HEADER } from '@/lib/site-hosting'

/**
 * Propagate site slug + path/search into request headers so layouts can
 * resolve `?site=` / host and redirect to exclusive subdomain/domain hosts.
 */
export function middleware(request: NextRequest) {
  const fromQuery = request.nextUrl.searchParams.get('site')
  const fromHost = siteSlugFromHost(request.headers.get('host'))
  const siteSlug = fromQuery || fromHost

  const requestHeaders = new Headers(request.headers)
  // M1: never trust inbound client-spoofed site header.
  requestHeaders.delete(FRONTEND_SITE_HEADER)
  requestHeaders.set(PATHNAME_HEADER, request.nextUrl.pathname)
  requestHeaders.set(SEARCH_HEADER, request.nextUrl.search)

  if (siteSlug && siteSlug !== MAIN_SITE_SLUG) {
    requestHeaders.set(FRONTEND_SITE_HEADER, siteSlug)
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  })
}

export const config = {
  matcher: [
    /*
     * Skip Next internals, Payload API/admin, and static assets.
     */
    '/((?!_next/static|_next/image|api/|admin/|favicon.ico|.*\\..*).*)',
  ],
}
