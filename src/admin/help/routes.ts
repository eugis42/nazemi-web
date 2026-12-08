/** Pathname helpers for admin help surfaces. */

export function normalizeAdminPath(pathname = window.location.pathname): string {
  return pathname.replace(/\/+$/, '') || '/'
}

export function isAdminDashboardPath(pathname = window.location.pathname): boolean {
  return normalizeAdminPath(pathname) === '/admin'
}

export function isAdminAccountPath(pathname = window.location.pathname): boolean {
  return /\/admin\/account\/?$/.test(normalizeAdminPath(pathname))
}

/** `/admin/collections/:slug` list (not create/edit/versions). */
export function isCollectionListPath(pathname = window.location.pathname): boolean {
  const path = normalizeAdminPath(pathname)
  return /^\/admin\/collections\/[^/]+$/.test(path)
}

export function collectionSlugFromPath(pathname = window.location.pathname): string | null {
  const path = normalizeAdminPath(pathname)
  const m = path.match(/^\/admin\/collections\/([^/]+)/)
  return m?.[1] ?? null
}

/** Edit (or create) document — not list, not versions/api. */
export function isCollectionDocumentPath(pathname = window.location.pathname): boolean {
  const path = normalizeAdminPath(pathname)
  // create: /collections/:slug/create
  // edit: /collections/:slug/:id
  // skip: .../versions, .../api, trash
  if (/\/admin\/collections\/[^/]+\/(versions|api|trash)(\/|$)/.test(path)) return false
  if (/\/admin\/collections\/[^/]+\/[^/]+\/versions(\/|$)/.test(path)) return false
  return /^\/admin\/collections\/[^/]+\/(create|[^/]+)$/.test(path)
}

export function isFormsDocumentPath(pathname = window.location.pathname): boolean {
  return collectionSlugFromPath(pathname) === 'forms' && isCollectionDocumentPath(pathname)
}

/** Content collections that get the document-pane tour. */
export const DOCUMENT_TOUR_COLLECTIONS = new Set([
  'stranky',
  'aktuality',
  'kalendar',
  'projekty',
  'workshopy',
  'publikace',
  'lide',
])

export function isContentDocumentPath(pathname = window.location.pathname): boolean {
  const slug = collectionSlugFromPath(pathname)
  return Boolean(slug && DOCUMENT_TOUR_COLLECTIONS.has(slug) && isCollectionDocumentPath(pathname))
}

/** Site settings faux-collections that redirect into Sites tabs. */
export function isSiteSettingsCollectionPath(pathname = window.location.pathname): boolean {
  const slug = collectionSlugFromPath(pathname)
  return slug === 'site-navigace' || slug === 'site-kontakt' || slug === 'site-paticka'
}

export function isSitesDocumentPath(pathname = window.location.pathname): boolean {
  return collectionSlugFromPath(pathname) === 'sites' && isCollectionDocumentPath(pathname)
}

export function isMediaListPath(pathname = window.location.pathname): boolean {
  return collectionSlugFromPath(pathname) === 'media' && isCollectionListPath(pathname)
}

export const TAXONOMY_COLLECTION_SLUGS = new Set([
  'tags',
  'workshop-audiences',
  'publication-types',
])

export function isTaxonomyListPath(pathname = window.location.pathname): boolean {
  const slug = collectionSlugFromPath(pathname)
  return Boolean(slug && TAXONOMY_COLLECTION_SLUGS.has(slug) && isCollectionListPath(pathname))
}

/** Document create/edit — Lexical fixed toolbar may mount here. */
export function pageMayHaveLexicalToolbar(pathname = window.location.pathname): boolean {
  return isCollectionDocumentPath(pathname)
}
