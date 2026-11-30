import { afterEach, describe, expect, it } from 'vitest'

import {
  normalizeHostname,
  normalizeSubdomainLabel,
  pathSearchWithoutSiteParam,
  siteCanonicalHost,
  subdomainParentHost,
  withSiteHref,
} from '@/lib/site-hosting'

describe('site-hosting', () => {
  const prev = process.env.NEXT_PUBLIC_SERVER_URL

  afterEach(() => {
    if (prev === undefined) delete process.env.NEXT_PUBLIC_SERVER_URL
    else process.env.NEXT_PUBLIC_SERVER_URL = prev
  })

  it('normalizes subdomain label and rejects FQDN', () => {
    expect(normalizeSubdomainLabel('NaNebi')).toBe('nanebi')
    expect(normalizeSubdomainLabel('nanebi.nazemi.cz')).toBeNull()
    expect(normalizeHostname('https://WWW.Example.cz/path')).toBe('www.example.cz')
  })

  it('builds subdomain canonical under server parent', () => {
    process.env.NEXT_PUBLIC_SERVER_URL = 'https://nazemi.cz'
    expect(
      siteCanonicalHost({
        slug: 'nanebi',
        hostingMode: 'subdomain',
        subdomain: 'nanebi',
        siteType: 'subsite',
      }),
    ).toBe('nanebi.nazemi.cz')
    expect(subdomainParentHost()).toBe('nazemi.cz')
  })

  it('uses localhost parent for local server URL', () => {
    process.env.NEXT_PUBLIC_SERVER_URL = 'http://nazemi.localhost'
    expect(subdomainParentHost()).toBe('localhost')
    expect(
      siteCanonicalHost({
        slug: 'brno',
        hostingMode: 'subdomain',
        subdomain: 'brno',
        siteType: 'subsite',
      }),
    ).toBe('brno.localhost')
  })

  it('parameter mode keeps ?site=; exclusive modes use absolute origin', () => {
    process.env.NEXT_PUBLIC_SERVER_URL = 'https://nazemi.cz'
    expect(withSiteHref('/aktuality', { slug: 'brno', hostingMode: 'parameter' })).toBe(
      '/aktuality?site=brno',
    )
    expect(
      withSiteHref('/aktuality', {
        slug: 'brno',
        hostingMode: 'subdomain',
        subdomain: 'brno',
        siteType: 'subsite',
      }),
    ).toBe('https://brno.nazemi.cz/aktuality')
    expect(
      withSiteHref('/x', {
        slug: 'p',
        hostingMode: 'domain',
        customDomain: 'www.projekt.cz',
        siteType: 'subsite',
      }),
    ).toBe('https://www.projekt.cz/x')
  })

  it('strips site query for redirect path', () => {
    expect(pathSearchWithoutSiteParam('/a', '?site=brno&page=2')).toBe('/a?page=2')
    expect(pathSearchWithoutSiteParam('/', '?site=brno')).toBe('/')
  })
})
