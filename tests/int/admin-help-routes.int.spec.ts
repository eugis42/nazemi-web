import { describe, expect, it } from 'vitest'

import {
  collectionSlugFromPath,
  isAdminDashboardPath,
  isCollectionDocumentPath,
  isCollectionListPath,
  isContentDocumentPath,
  isFormsDocumentPath,
  isMediaListPath,
  isSitesDocumentPath,
  isTaxonomyListPath,
  pageMayHaveLexicalToolbar,
} from '@/admin/help/routes'

describe('admin help routes', () => {
  it('detects dashboard / list / document / forms surfaces', () => {
    expect(isAdminDashboardPath('/admin')).toBe(true)
    expect(isAdminDashboardPath('/admin/')).toBe(true)
    expect(isAdminDashboardPath('/admin/collections/stranky')).toBe(false)

    expect(isCollectionListPath('/admin/collections/stranky')).toBe(true)
    expect(isCollectionListPath('/admin/collections/stranky/12')).toBe(false)

    expect(isCollectionDocumentPath('/admin/collections/stranky/12')).toBe(true)
    expect(isCollectionDocumentPath('/admin/collections/stranky/create')).toBe(true)
    expect(isCollectionDocumentPath('/admin/collections/stranky/12/versions')).toBe(false)

    expect(isContentDocumentPath('/admin/collections/aktuality/3')).toBe(true)
    expect(isContentDocumentPath('/admin/collections/forms/3')).toBe(false)

    expect(isFormsDocumentPath('/admin/collections/forms/9')).toBe(true)
    expect(collectionSlugFromPath('/admin/collections/workshopy/1')).toBe('workshopy')

    expect(isSitesDocumentPath('/admin/collections/sites/1')).toBe(true)
    expect(isSitesDocumentPath('/admin/collections/sites')).toBe(false)
    expect(isMediaListPath('/admin/collections/media')).toBe(true)
    expect(isMediaListPath('/admin/collections/media/1')).toBe(false)
    expect(isTaxonomyListPath('/admin/collections/tags')).toBe(true)
    expect(isTaxonomyListPath('/admin/collections/workshop-audiences')).toBe(true)
    expect(isTaxonomyListPath('/admin/collections/publication-types')).toBe(true)
    expect(isTaxonomyListPath('/admin/collections/tags/1')).toBe(false)

    expect(pageMayHaveLexicalToolbar('/admin/collections/stranky/1')).toBe(true)
    expect(pageMayHaveLexicalToolbar('/admin/collections/stranky')).toBe(false)
    expect(pageMayHaveLexicalToolbar('/admin')).toBe(false)
  })
})
