import { notFound } from 'next/navigation'

import type { Site } from '@/payload-types'
import type { MenuItem } from '@/lib/menu'
import { resolveMenuItem } from '@/lib/menu'

export type EnabledCollectionKey = keyof NonNullable<Site['enabledCollections']>

/** Default FE section names (admin collection labels stay Czech originals). */
export const DEFAULT_COLLECTION_LABELS: Record<EnabledCollectionKey, string> = {
  aktuality: 'Aktuality',
  kalendar: 'Kalendář',
  projekty: 'Projekty',
  workshopy: 'Workshopy',
  publikace: 'Publikace',
  lide: 'Lidé',
}

type CollectionLabelSite = { collectionLabels?: Site['collectionLabels'] } | null | undefined

function collectionLabelEntry(
  site: CollectionLabelSite,
  key: EnabledCollectionKey,
): { label?: string | null; subheadline?: string | null } | string | null | undefined {
  return site?.collectionLabels?.[key]
}

/** Site override from Funkcionalita → collectionLabels.label, else default. */
export function getCollectionLabel(site: CollectionLabelSite, key: EnabledCollectionKey): string {
  const entry = collectionLabelEntry(site, key)
  const raw =
    typeof entry === 'string'
      ? entry
      : entry && typeof entry === 'object'
        ? entry.label
        : null
  if (typeof raw === 'string' && raw.trim()) return raw.trim()
  return DEFAULT_COLLECTION_LABELS[key]
}

/** Optional FE subheadline under listing H1 (Funkcionalita → collectionLabels.subheadline). */
export function getCollectionSubheadline(
  site: CollectionLabelSite,
  key: EnabledCollectionKey,
): string | null {
  const entry = collectionLabelEntry(site, key)
  if (!entry || typeof entry === 'string') return null
  const raw = entry.subheadline
  return typeof raw === 'string' && raw.trim() ? raw.trim() : null
}

const HREF_TO_COLLECTION: { prefix: string; key: EnabledCollectionKey }[] = [
  { prefix: '/aktuality', key: 'aktuality' },
  { prefix: '/kalendar', key: 'kalendar' },
  { prefix: '/projekty', key: 'projekty' },
  { prefix: '/workshopy', key: 'workshopy' },
  { prefix: '/publikace', key: 'publikace' },
  { prefix: '/kontakt', key: 'lide' },
  { prefix: '/lide', key: 'lide' },
]

export function collectionKeyForHref(href?: string | null): EnabledCollectionKey | null {
  if (!href || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('#')) {
    return null
  }
  const path = href.split('?')[0].replace(/\/$/, '') || '/'
  for (const entry of HREF_TO_COLLECTION) {
    if (path === entry.prefix || path.startsWith(`${entry.prefix}/`)) {
      return entry.key
    }
  }
  return null
}

export function isCollectionEnabled(site: Site, key: EnabledCollectionKey) {
  const flags = site.enabledCollections
  if (!flags) return true
  const value = flags[key]
  return value !== false
}

export function assertCollectionEnabled(site: Site, key: EnabledCollectionKey) {
  if (!isCollectionEnabled(site, key)) notFound()
}

export function filterMenuByEnabledCollections(
  items: MenuItem[] | null | undefined,
  site: Site,
): MenuItem[] {
  if (!items?.length) return []

  return items
    .map((item) => {
      const resolved = resolveMenuItem(item)
      if (resolved?.kind === 'link') {
        const key = collectionKeyForHref(resolved.href)
        if (key && !isCollectionEnabled(site, key)) return null
      }

      const children = (item.children || [])
        .map((child) => {
          const childResolved = resolveMenuItem(child)
          if (childResolved?.kind === 'link') {
            const childKey = collectionKeyForHref(childResolved.href)
            if (childKey && !isCollectionEnabled(site, childKey)) return null
          }
          return child
        })
        .filter(Boolean) as NonNullable<MenuItem['children']>

      return {
        ...item,
        children: children.length ? children : undefined,
      }
    })
    .filter(Boolean) as MenuItem[]
}
