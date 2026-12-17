import type { CollectionConfig } from 'payload'

import { adminCollectionAccess, hiddenForEditor } from '@/access/roles'
import {
  adminDocumentTitleClass,
  draftStatusListCellField,
  imageUploadFilter,
  siteField,
  uploadPreviewListCellAdmin,
} from '@/fields/shared'
import { makeSlugUniqueOnDuplicate } from '@/hooks/content-hooks'
import { ADMIN_NAV_SITE_CONTENT } from '@/lib/admin-nav-groups'
import { siteContentLivePreviewUrl } from '@/lib/live-preview'
import { getAdminSiteSlugFromRequest, getScopedBaseFilter } from '@/lib/site-context'
import { slugify } from '@/lib/slug'

export const Lide = {
  slug: 'lide',
  access: adminCollectionAccess,
  /** Drag-and-drop list order per site (`_order`). */
  orderable: true,
  admin: {
    hidden: hiddenForEditor,
    baseFilter: getScopedBaseFilter(),
    components: {
      edit: {
        beforeDocumentControls: ['/components/admin/DocTourAnchors#DocTourAnchors'],
      },
    },
    defaultColumns: ['name', 'image', 'role', 'site', '_status'],
    group: ADMIN_NAV_SITE_CONTENT,
    listSearchableFields: ['name', 'role', 'email', 'slug'],
    livePreview: {
      url: ({ data, payload }) => siteContentLivePreviewUrl('lide', data, payload),
    },
    preview: (data, { req }) => siteContentLivePreviewUrl('lide', data, req.payload),
    useAsTitle: 'name',
  },
  defaultPopulate: {
    name: true,
    slug: true,
    role: true,
    email: true,
    phone: true,
    image: true,
    site: true,
  },
  defaultSort: '_order',
  fields: [
    {
      name: 'image',
      type: 'upload',
      label: 'Fotografie',
      relationTo: 'media',
      filterOptions: imageUploadFilter,
      admin: {
        ...uploadPreviewListCellAdmin,
        position: 'sidebar',
      },
    },
    {
      name: 'name',
      type: 'text',
      label: 'Jméno',
      required: true,
      admin: {
        className: adminDocumentTitleClass,
      },
    },
    {
      name: 'slug',
      type: 'text',
      label: 'Slug',
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Vygeneruje se ze jména při prvním uložení. Veřejná stránka: /lide/{slug}.',
      },
    },
    {
      name: 'role',
      type: 'text',
      label: 'Role',
    },
    {
      type: 'row',
      fields: [
        {
          name: 'phone',
          type: 'text',
          label: 'Telefon',
          admin: { width: '50%' },
        },
        {
          name: 'email',
          type: 'email',
          label: 'E-mail',
          admin: { width: '50%' },
        },
      ],
    },
    {
      name: 'content',
      type: 'richText',
      label: 'Obsah',
      admin: {
        description: 'Bio / text na veřejné stránce osoby.',
      },
    },
    {
      ...siteField,
      admin: {
        ...siteField.admin,
        description: 'Web, na kterém se osoba zobrazí v kontaktech a má veřejnou stránku.',
      },
    },
    draftStatusListCellField,
  ],
  hooks: {
    beforeChange: [
      async ({ data, req }) => {
        const nextData = { ...(data || {}) } as Record<string, unknown>

        if (!nextData.slug && typeof nextData.name === 'string' && nextData.name) {
          nextData.slug = slugify(nextData.name)
        }

        if (!nextData.site) {
          const activeSiteSlug = getAdminSiteSlugFromRequest(req)
          const siteResult = await req.payload.find({
            collection: 'sites',
            depth: 0,
            limit: 1,
            pagination: false,
            where: {
              slug: {
                equals: activeSiteSlug,
              },
            },
          })

          if (siteResult.docs[0]?.id) {
            nextData.site = siteResult.docs[0].id
          }
        }

        return nextData
      },
    ],
    beforeDuplicate: [
      async ({ data }: { data: Partial<Record<string, unknown>> }) => {
        const next = await makeSlugUniqueOnDuplicate({ data })
        if (typeof next.name === 'string') {
          return {
            ...next,
            name: next.name.includes('(kopie)') ? next.name : `${next.name} (kopie)`,
          }
        }
        return next
      },
    ],
  },
  indexes: [
    {
      fields: ['site', 'slug'],
      unique: true,
    },
  ],
  labels: {
    plural: 'Lidé',
    singular: 'Člověk',
  },
  versions: {
    drafts: true,
  },
} as CollectionConfig
