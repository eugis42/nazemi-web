import type { Block, Field } from 'payload'

import { additionalColorField } from '@/fields/additionalColor'
import { callToActionField } from '@/fields/cta'
import { navLinkTargetFields } from '@/fields/menu'
import { imageUploadFilter } from '@/fields/shared'
import {
  BLOCK_GROUP_HOME,
  BLOCK_GROUP_PAGE,
  blockPickerAdmin,
} from '@/blocks/blockMeta'

export const HomepageHeroBlock: Block = {
  slug: 'hero',
  labels: {
    plural: 'Hero bloky',
    singular: 'Hero',
  },
  admin: blockPickerAdmin({
    // Shared across homepage + pages + workshops (allBlocks pool).
    group: BLOCK_GROUP_PAGE,
    thumb: 'hero',
  }),
  fields: [
    {
      name: 'segments',
      type: 'array',
      label: 'Části nadpisu',
      labels: {
        plural: 'Části',
        singular: 'Část',
      },
      minRows: 1,
      admin: {
        components: {
          RowLabel: '/components/admin/ArrayFieldRowLabel#ArrayFieldRowLabel',
        },
        initCollapsed: true,
      },
      fields: [
        {
          name: 'text',
          type: 'text',
          label: 'Text',
          required: true,
        },
        additionalColorField({
          allowNone: true,
          defaultValue: '',
          label: 'Podtržení',
          name: 'underline',
        }),
      ],
    },
    {
      name: 'subheadline',
      type: 'textarea',
      label: 'Podnadpis',
    },
    callToActionField(),
  ],
}

export const EventsGridBlock: Block = {
  slug: 'events',
  labels: {
    plural: 'Bloky událostí',
    singular: 'Události',
  },
  admin: blockPickerAdmin({
    group: BLOCK_GROUP_HOME,
    thumb: 'events',
  }),
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Nadpis',
      defaultValue: 'Co se děje v NaZemi',
    },
    callToActionField(),
    {
      name: 'selection',
      type: 'select',
      label: 'Výběr položek',
      defaultValue: 'auto',
      options: [
        { label: 'Automaticky (nejbližší)', value: 'auto' },
        { label: 'Ruční výběr', value: 'manual' },
      ],
    },
    {
      name: 'limit',
      type: 'number',
      label: 'Počet (auto)',
      defaultValue: 3,
      min: 3,
      max: 6,
      admin: {
        condition: (_, siblingData) => siblingData?.selection === 'auto',
        description: 'Min. 3, max. 6.',
      },
    },
    {
      name: 'items',
      type: 'relationship',
      label: 'Události',
      relationTo: 'kalendar',
      hasMany: true,
      admin: {
        condition: (_, siblingData) => siblingData?.selection === 'manual',
        description: 'Min. 3, max. 6 událostí.',
      },
      validate: (value, { siblingData }) => {
        const selection = (siblingData as { selection?: string } | undefined)?.selection
        if (selection !== 'manual') return true
        if (!Array.isArray(value) || value.length === 0) {
          return 'Vyberte alespoň 3 události.'
        }
        if (value.length < 3) return 'Vyberte alespoň 3 události.'
        if (value.length > 6) return 'Vyberte nejvýše 6 událostí.'
        return true
      },
    },
  ],
}

/**
 * Former single link per pillar. Hidden, kept so no column is dropped; rendered
 * only while `actions` is empty (see `scripts/migrate-pillar-actions.ts`).
 */
function legacyPillarLinkFields(): Field[] {
  const fields: Field[] = [
    { name: 'buttonLabel', type: 'text', label: 'Text tlačítka' },
    {
      name: 'linkType',
      type: 'select',
      label: 'Typ odkazu',
      defaultValue: 'external',
      options: [
        { label: 'Interní', value: 'internal' },
        { label: 'Zadat URL', value: 'external' },
      ],
    },
    ...navLinkTargetFields({ compactDbNames: true, skipLinkType: true }),
  ]
  return fields.map((field) => {
    const hidden = { ...field, admin: { ...('admin' in field ? field.admin : {}), hidden: true } }
    // Editors cannot see these fields, so they must never block a save.
    return ('relationTo' in field || field.type === 'text'
      ? { ...hidden, validate: () => true }
      : hidden) as Field
  })
}

export const PillarsBlock: Block = {
  slug: 'pillars',
  labels: {
    plural: 'Bloky pilířů',
    singular: 'Pilíře',
  },
  admin: blockPickerAdmin({
    group: BLOCK_GROUP_HOME,
    thumb: 'pillars',
  }),
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Nadpis',
      defaultValue: 'O co nám jde',
    },
    callToActionField(),
    {
      name: 'pillars',
      type: 'array',
      label: 'Pilíře',
      maxRows: 3,
      labels: {
        plural: 'Pilíře',
        singular: 'Pilíř',
      },
      admin: {
        components: {
          RowLabel: '/components/admin/ArrayFieldRowLabel#ArrayFieldRowLabel',
        },
        initCollapsed: true,
      },
      fields: [
        additionalColorField({
          label: 'Barva',
          name: 'color',
          required: true,
        }),
        {
          name: 'title',
          type: 'text',
          label: 'Název',
          required: true,
        },
        {
          name: 'body',
          type: 'textarea',
          label: 'Text',
          required: true,
        },
        callToActionField({
          admin: {
            components: {
              RowLabel: '/components/admin/MenuItemRowLabel#MenuItemRowLabel',
            },
            description:
              'Max. 4 tlačítka. Jedno = klikací celá karta, více = samostatná tlačítka.',
            initCollapsed: true,
          },
          maxRows: 4,
        }),
        ...legacyPillarLinkFields(),
      ],
    },
  ],
}

export const NewsGridBlock: Block = {
  slug: 'news',
  labels: {
    plural: 'Bloky aktualit',
    singular: 'Aktuality',
  },
  admin: blockPickerAdmin({
    group: BLOCK_GROUP_HOME,
    thumb: 'news',
  }),
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Nadpis',
      defaultValue: 'Aktuality',
    },
    callToActionField(),
    {
      name: 'selection',
      type: 'select',
      label: 'Výběr položek',
      defaultValue: 'auto',
      options: [
        { label: 'Automaticky (nejnovější)', value: 'auto' },
        { label: 'Ruční výběr', value: 'manual' },
      ],
    },
    {
      name: 'limit',
      type: 'number',
      label: 'Počet (auto)',
      defaultValue: 3,
      min: 3,
      max: 6,
      admin: {
        condition: (_, siblingData) => siblingData?.selection === 'auto',
        description: 'Min. 3, max. 6.',
      },
    },
    {
      name: 'items',
      type: 'relationship',
      label: 'Aktuality',
      relationTo: 'aktuality',
      hasMany: true,
      admin: {
        condition: (_, siblingData) => siblingData?.selection === 'manual',
        description: 'Min. 3, max. 6 aktualit.',
      },
      validate: (value, { siblingData }) => {
        const selection = (siblingData as { selection?: string } | undefined)?.selection
        if (selection !== 'manual') return true
        if (!Array.isArray(value) || value.length === 0) {
          return 'Vyberte alespoň 3 aktuality.'
        }
        if (value.length < 3) return 'Vyberte alespoň 3 aktuality.'
        if (value.length > 6) return 'Vyberte nejvýše 6 aktualit.'
        return true
      },
    },
  ],
}

export const ProjectsListBlock: Block = {
  slug: 'projects',
  labels: {
    plural: 'Bloky projektů',
    singular: 'Projekty',
  },
  admin: blockPickerAdmin({
    group: BLOCK_GROUP_HOME,
    thumb: 'projects',
  }),
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Nadpis',
      defaultValue: 'Naše projekty',
    },
    callToActionField(),
    {
      name: 'items',
      type: 'relationship',
      label: 'Projekty',
      relationTo: 'projekty',
      hasMany: true,
      required: true,
      admin: {
        description: 'Vyberte projekty a seřaďte je přetažením.',
      },
    },
  ],
}

export const AboutBlock: Block = {
  slug: 'about',
  labels: {
    plural: 'Bloky O nás',
    singular: 'O nás',
  },
  admin: blockPickerAdmin({
    group: BLOCK_GROUP_HOME,
    thumb: 'about',
  }),
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Nadpis',
      defaultValue: 'NaZemi',
    },
    callToActionField(),
    {
      name: 'image',
      type: 'upload',
      label: 'Obrázek',
      relationTo: 'media',
      filterOptions: imageUploadFilter,
    },
    {
      name: 'columns',
      type: 'array',
      label: 'Sloupce',
      maxRows: 3,
      labels: {
        plural: 'Sloupce',
        singular: 'Sloupec',
      },
      admin: {
        components: {
          RowLabel: '/components/admin/ArrayFieldRowLabel#ArrayFieldRowLabel',
        },
        description: 'Max. 3 sloupce — na frontendu vždy přes celou šířku kontejneru.',
        initCollapsed: true,
      },
      fields: [
        {
          name: 'title',
          type: 'text',
          label: 'Nadpis',
          required: true,
        },
        {
          name: 'body',
          type: 'textarea',
          label: 'Text',
          required: true,
        },
      ],
    },
  ],
}

export const homepageBlocks = [
  HomepageHeroBlock,
  EventsGridBlock,
  PillarsBlock,
  NewsGridBlock,
  ProjectsListBlock,
  AboutBlock,
]
