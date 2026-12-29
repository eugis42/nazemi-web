import type { Block, Field } from 'payload'

import {
  BLOCK_GROUP_PAGE,
  blockPickerAdmin,
} from '@/blocks/blockMeta'
import { CallToActionBlock } from '@/blocks/callToAction'
import { ExpandingParagraphBlock } from '@/blocks/expandingParagraph'
import { ExternalLinkCardBlock } from '@/blocks/externalLinkCard'
import { FilterLinkBlock } from '@/blocks/filterLink'
import { FormEmbedBlock } from '@/blocks/formEmbed'
import { IframeEmbedBlock } from '@/blocks/iframeEmbed'
import { additionalColorField } from '@/fields/additionalColor'
import { columnCallToActionField } from '@/fields/cta'
import { imageUploadFilter } from '@/fields/shared'
import {
  hrefFieldDescription,
  validateOptionalHref,
} from '@/fields/validateHref'

export { ExpandingParagraphBlock }

export const RichTextBlock: Block = {
  slug: 'richText',
  labels: {
    plural: 'Textové bloky',
    singular: 'Textový blok',
  },
  admin: blockPickerAdmin({
    group: BLOCK_GROUP_PAGE,
    thumb: 'richText',
  }),
  fields: [
    {
      name: 'content',
      type: 'richText',
      label: 'Obsah',
      required: true,
    },
  ],
}

export const GalleryBlock: Block = {
  slug: 'gallery',
  labels: {
    plural: 'Galerie',
    singular: 'Galerie',
  },
  admin: blockPickerAdmin({
    group: BLOCK_GROUP_PAGE,
    thumb: 'gallery',
  }),
  fields: [
    {
      name: 'images',
      type: 'upload',
      label: 'Obrázky',
      relationTo: 'media',
      hasMany: true,
      required: true,
      minRows: 1,
      filterOptions: imageUploadFilter,
      admin: {
        description: 'Pouze obrázky — video patří do samostatného bloku.',
      },
    },
    {
      name: 'columns',
      type: 'select',
      label: 'Sloupce (desktop)',
      defaultValue: '2',
      options: [
        { label: '1', value: '1' },
        { label: '2', value: '2' },
        { label: '3', value: '3' },
      ],
      admin: {
        condition: (_, siblingData) =>
          Array.isArray(siblingData?.images) && siblingData.images.length > 1,
        description: 'Počet sloupců mřížky na desktopu (1–3).',
      },
    },
    {
      name: 'caption',
      type: 'text',
      label: 'Popisek',
    },
  ],
}

/**
 * Funding / support logos — title, align, per-logo image + optional link.
 * Row shape (not hasMany+side links) so href sits next to the upload.
 */
export const LogoStripBlock: Block = {
  slug: 'logoStrip',
  labels: {
    plural: 'Pásy log',
    singular: 'Pás log',
  },
  admin: blockPickerAdmin({
    group: BLOCK_GROUP_PAGE,
    thumb: 'logoStrip',
  }),
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Nadpis',
    },
    {
      name: 'align',
      type: 'radio',
      label: 'Zarovnání',
      defaultValue: 'left',
      options: [
        { label: 'Doleva', value: 'left' },
        { label: 'Na střed', value: 'center' },
      ],
      admin: {
        layout: 'horizontal',
      },
    },
    {
      name: 'logos',
      type: 'array',
      label: 'Loga',
      labels: {
        plural: 'Loga',
        singular: 'Logo',
      },
      minRows: 1,
      required: true,
      fields: [
        {
          name: 'image',
          type: 'upload',
          label: 'Obrázek',
          relationTo: 'media',
          required: true,
          filterOptions: imageUploadFilter,
        },
        {
          name: 'href',
          type: 'text',
          label: 'Odkaz',
          validate: validateOptionalHref,
        },
      ],
    },
  ],
}

/**
 * Legacy — redundant with page headers. Kept registered so existing rows still
 * load/edit/render; hidden from Add Block via `BlocksFieldHidePageIntro`.
 */
export const PageIntroBlock: Block = {
  slug: 'pageIntro',
  labels: {
    plural: 'Úvodní hlavičky',
    singular: 'Úvodní hlavička',
  },
  fields: [

    additionalColorField({
      allowNone: true,
      label: 'Barva pozadí',
      name: 'headerColor',
    }),
    {
      name: 'coverImage',
      type: 'upload',
      label: 'Úvodní obrázek',
      relationTo: 'media',
      filterOptions: imageUploadFilter,
      admin: {
        description: 'Pokud je nastaven, překryje barevné pozadí.',
      },
    },
    {
      name: 'lead',
      type: 'textarea',
      label: 'Perex (volitelně přepíše perex stránky)',
    },
  ],
}

/** One optional fill for all cells of a framed Sloupce block. */
function columnsBackgroundField(): Field {
  const field = additionalColorField({
    allowNone: true,
    label: 'Barva pozadí',
    name: 'backgroundColor',
  })
  return {
    ...field,
    admin: {
      ...field.admin,
      condition: (_, siblingData) =>
        siblingData?.style === 'bordered' || siblingData?.style === 'table',
      description: 'Pozadí sloupců z doplňkových barev webu. Text zůstává v primární barvě.',
    },
  }
}

/**
 * Sloupce — unlimited columns, max 3 per row (exactly 4 → 2+2). Slug stays `threeColumns`.
 * `style`: clean (plain) | bordered (former Karty) | table (bordered, collapsed gaps).
 * Column titles live in Lexical `body` as H2 (no separate headline/prefix/title fields).
 */
export const ThreeColumnsBlock: Block = {
  slug: 'threeColumns',
  labels: {
    plural: 'Sloupce',
    singular: 'Sloupce',
  },
  admin: blockPickerAdmin({
    group: BLOCK_GROUP_PAGE,
    thumb: 'threeColumns',
  }),
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Nadpis',
    },
    {
      name: 'style',
      type: 'select',
      label: 'Styl',
      defaultValue: 'clean',
      options: [
        { label: 'Čisté sloupce', value: 'clean' },
        { label: 'Sloupce s ohraničením', value: 'bordered' },
        { label: 'Tabulka', value: 'table' },
      ],
      admin: {
        description:
          'Čisté = bez rámečků. Ohraničení = karty s mezerami. Tabulka = ohraničení bez mezer (sdílené linky).',
      },
    },
    columnsBackgroundField(),
    {
      name: 'columns',
      type: 'array',
      label: 'Sloupce',
      minRows: 1,
      labels: {
        plural: 'Sloupce',
        singular: 'Sloupec',
      },
      admin: {
        components: {
          RowLabel: '/components/admin/ArrayFieldRowLabel#SloupecRowLabel',
        },
        description: 'Libovolný počet sloupců (max. 3 v řadě). Nadpis sloupce dejte do Textu jako H2.',
        initCollapsed: true,
      },
      fields: [
        {
          name: 'image',
          type: 'upload',
          label: 'Obrázek',
          relationTo: 'media',
          filterOptions: imageUploadFilter,
          admin: {
            description: 'Volitelné. Zobrazí se nahoře ve formátu 4:3.',
          },
        },
        {
          name: 'body',
          type: 'richText',
          label: 'Text',
        },
        columnCallToActionField(),
      ],
    },
  ],
}

/** Pickable page blocks. `PageIntroBlock` stays exported for legacy docs — see `allBlocks` / `legacyBlocks`. */
export const pageBlocks = [
  RichTextBlock,
  ExpandingParagraphBlock,
  GalleryBlock,
  LogoStripBlock,
  ThreeColumnsBlock,
  CallToActionBlock,
  FormEmbedBlock,
  ExternalLinkCardBlock,
  FilterLinkBlock,
  IframeEmbedBlock,
]
