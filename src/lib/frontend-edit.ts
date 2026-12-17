import { headers } from 'next/headers'

import { isAdmin, userRole } from '@/access/roles'
import { getPayloadClient } from '@/lib/frontend'

/** Collections with FE detail views editors can jump into from the site. */
export type FrontendEditableCollection =
  | 'stranky'
  | 'aktuality'
  | 'kalendar'
  | 'workshopy'
  | 'publikace'
  | 'projekty'
  | 'lide'

/** Mirrors `editorCollectionAccess` in access/roles. */
const EDITOR_COLLECTIONS = new Set<FrontendEditableCollection>(['aktuality', 'kalendar', 'workshopy', 'publikace'])

/**
 * Admin edit URL for the current doc, or null if visitor cannot update.
 * Uses Payload `auth({ headers })` (same cookie session as /admin).
 */
export async function resolveAdminEditHref(
  collection: FrontendEditableCollection,
  id: number | string | null | undefined,
): Promise<string | null> {
  if (id == null || id === '') return null

  const headerStore = await headers()
  // Cheap skip for anonymous majority — Payload auth cookie name.
  const cookie = headerStore.get('cookie') || ''
  if (!cookie.includes('payload-token')) return null

  const payload = await getPayloadClient()
  const { user } = await payload.auth({ headers: headerStore })
  if (!userRole(user)) return null
  if (!isAdmin(user) && !EDITOR_COLLECTIONS.has(collection)) return null

  return `/admin/collections/${collection}/${id}`
}
