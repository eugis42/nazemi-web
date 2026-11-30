/**
 * Sub-site public hosting: parameter (?site=) | subdomain | custom domain.
 * Canonical host + href helpers — redirects live in resolveSiteFromCurrentRequest.
 */

import { MAIN_SITE_SLUG } from '@/lib/site-context'

export type SiteHostingMode = 'parameter' | 'subdomain' | 'domain'

export type SiteHrefContext = {
  slug: string
  siteType?: 'main' | 'subsite' | null
  hostingMode?: SiteHostingMode | null
  subdomain?: string | null
  customDomain?: string | null
}

/** Header: raw search including leading `?` (middleware). */
export const SEARCH_HEADER = 'x-search'

function publicHostname(): string | null {
  const raw = process.env.NEXT_PUBLIC_SERVER_URL?.trim()
  if (!raw) return null
  try {
    return new URL(raw).hostname.toLowerCase()
  } catch {
    return null
  }
}

/** Parent for `{label}.…` — apex of NEXT_PUBLIC_SERVER_URL (www stripped). */
export function subdomainParentHost(): string {
  const published = publicHostname() || 'localhost'
  const bare = published.replace(/^www\./, '')
  // Local: brno.localhost (see siteSlugFromHost), not brno.nazemi.localhost
  if (bare === 'localhost' || bare.endsWith('.localhost')) return 'localhost'
  return bare
}

export function normalizeHostname(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null
  let v = raw.trim().toLowerCase()
  if (!v) return null
  v = v.replace(/^https?:\/\//, '')
  v = v.split('/')[0] || ''
  v = v.split('?')[0] || ''
  v = v.split('#')[0] || ''
  v = v.replace(/:\d+$/, '')
  v = v.replace(/\.$/, '')
  if (!v || v.includes(' ') || v.includes('@')) return null
  return v
}

/** Label only: `nanebi`, not `nanebi.nazemi.cz`. */
export function normalizeSubdomainLabel(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null
  const v = raw.trim().toLowerCase()
  if (!v) return null
  if (v.includes('.') || v.includes('/') || v.includes(':') || /\s/.test(v)) return null
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(v)) return null
  return v
}

export function effectiveHostingMode(site: SiteHrefContext): SiteHostingMode {
  if (site.siteType === 'main' || site.slug === MAIN_SITE_SLUG) return 'parameter'
  const mode = site.hostingMode
  if (mode === 'subdomain' || mode === 'domain' || mode === 'parameter') return mode
  return 'parameter'
}

/**
 * Canonical hostname for exclusive modes, or null when parameter/main
 * (stay on current apex with ?site=).
 */
export function siteCanonicalHost(site: SiteHrefContext): string | null {
  const mode = effectiveHostingMode(site)
  if (mode === 'parameter') return null

  if (mode === 'subdomain') {
    const label = normalizeSubdomainLabel(site.subdomain) || normalizeSubdomainLabel(site.slug)
    if (!label) return null
    return `${label}.${subdomainParentHost()}`
  }

  return normalizeHostname(site.customDomain)
}

export function siteCanonicalOrigin(site: SiteHrefContext): string | null {
  const host = siteCanonicalHost(site)
  if (!host) return null
  return `https://${host}`
}

/** Hostnames that should resolve to this site (canonical + www twin for custom domain). */
export function siteHostAliases(site: SiteHrefContext): string[] {
  const canonical = siteCanonicalHost(site)
  if (!canonical) return []
  const aliases = new Set<string>([canonical])
  if (effectiveHostingMode(site) === 'domain') {
    if (canonical.startsWith('www.')) aliases.add(canonical.slice(4))
    else aliases.add(`www.${canonical}`)
  }
  return [...aliases]
}

export function hostMatchesSite(host: string | null | undefined, site: SiteHrefContext): boolean {
  const hostname = host?.split(':')[0]?.toLowerCase()
  if (!hostname) return false
  return siteHostAliases(site).includes(hostname)
}

/**
 * True when request host is the published main apex (not a sub-web host).
 */
export function isPublishedMainHost(host?: null | string): boolean {
  if (!host) return false
  const hostname = host.split(':')[0]?.toLowerCase()
  if (!hostname) return false
  const published = publicHostname()
  if (!published) return false
  return (
    hostname === published ||
    hostname === `www.${published}` ||
    published === `www.${hostname}`
  )
}

/**
 * Build absolute href on canonical host, or relative ?site= for parameter mode.
 * Accepts slug string (parameter fallback) or hosting context.
 */
export function withSiteHref(href: string, site: string | SiteHrefContext): string {
  if (!href || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('#')) {
    return href
  }

  const ctx: SiteHrefContext = typeof site === 'string' ? { slug: site } : site
  if (!ctx.slug || ctx.slug === MAIN_SITE_SLUG) return href

  const origin = siteCanonicalOrigin(ctx)
  if (origin) {
    if (href.startsWith('/')) return `${origin}${href}`
    return `${origin}/${href}`
  }

  const sep = href.includes('?') ? '&' : '?'
  return `${href}${sep}site=${encodeURIComponent(ctx.slug)}`
}

/** Path + search with `site` query stripped (for exclusive-host redirects). */
export function pathSearchWithoutSiteParam(pathname: string, search: string): string {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  params.delete('site')
  const q = params.toString()
  return q ? `${pathname}?${q}` : pathname
}
