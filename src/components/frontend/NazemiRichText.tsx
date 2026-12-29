import {
  LinkJSXConverter,
  RichText as PayloadRichText,
} from '@payloadcms/richtext-lexical/react'
import type {
  SerializedBlockNode,
  SerializedLinkNode,
  SerializedQuoteNode,
  SerializedRelationshipNode,
  SerializedTableCellNode,
  SerializedUploadNode,
} from '@payloadcms/richtext-lexical'
import type { ComponentProps, CSSProperties, ReactNode } from 'react'

import { CallToActionBlockView } from '@/components/frontend/CallToActionBlock'
import { ExpandingParagraph } from '@/components/frontend/ExpandingParagraph'
import { ExternalLinkCardView } from '@/components/frontend/ExternalLinkCard'
import { FilterLinkBlockView } from '@/components/frontend/FilterLinkBlock'
import { FormEmbedBlockView } from '@/components/frontend/FormEmbedBlock'
import { IframeEmbedBlockView } from '@/components/frontend/IframeEmbedBlock'
import { GalleryBlock } from '@/components/frontend/GalleryBlock'
import { LogoStrip } from '@/components/frontend/LogoStrip'
import { resolveLogoStripItems } from '@/lib/logo-strip'
import { MediaAuthorshipTag } from '@/components/frontend/MediaAuthorshipTag'
import { RichTextRelation } from '@/components/frontend/RichTextRelation'
import {
  SpeakersBlockView,
  TestimonialsBlockView,
} from '@/components/frontend/SpeakersTestimonialsBlocks'
import { mediaAlt, mediaAuthorship, mediaSizeURL, mediaURL } from '@/lib/content'
import { resolveGalleryImages } from '@/lib/gallery'
import { TEXT_UNDERLINE_THICKNESS, textColorCss } from '@/lib/lexical-text-color'
import { isExternalHref } from '@/lib/links'
import type { Media } from '@/payload-types'
import dynamic from 'next/dynamic'

/** Lazy — avoids NazemiRichText ↔ BlockRenderers circular import (stack overflow). */
const ColumnsBlock = dynamic(
  () =>
    import('@/components/frontend/BlockRenderers').then((m) => ({
      default: m.ColumnsBlock,
    })),
  { ssr: true },
)

/** Lexical serializes TextStateFeature attrs under `"$"`. */
const NODE_STATE_KEY = '$' as const

function applyTextColorState(
  node: { [NODE_STATE_KEY]?: Record<string, string> },
  children: ReactNode,
): ReactNode {
  const state = node[NODE_STATE_KEY]
  const token = state?.color
  if (!token || token === 'ground') return children
  const color = textColorCss(token)
  if (!color) return children
  return (
    <span
      className="rt-text-color"
      data-color={token}
      style={{
        textDecorationColor: color,
        textDecorationLine: 'underline',
        textDecorationThickness: TEXT_UNDERLINE_THICKNESS,
      }}
    >
      {children}
    </span>
  )
}

type RichTextProps = {
  className?: string
  data?: ComponentProps<typeof PayloadRichText>['data'] | null
  siteSlug?: string
} & Omit<ComponentProps<typeof PayloadRichText>, 'data' | 'converters'>

type GalleryFields = {
  blockType: 'gallery'
  caption?: string | null
  columns?: '1' | '2' | '3' | null
  images?: unknown
}

type ExpandingParagraphFields = {
  blockType: 'expandingParagraph'
  body?: ComponentProps<typeof PayloadRichText>['data'] | null
  summary?: string | null
}

type LogoStripFields = {
  align?: string | null
  blockType: 'logoStrip'
  images?: unknown
  links?: unknown
  logos?: unknown
  title?: string | null
} // images/links = legacy shape until editors re-save

type SpeakersFields = {
  blockType: 'speakers'
  people?: unknown
  title?: string | null
}

type TestimonialsFields = {
  blockType: 'testimonials'
  items?: unknown
  title?: string | null
}

type ThreeColumnsFields = {
  blockType: 'threeColumns'
  borders?: boolean | null
  columns?: unknown
  style?: string | null
  title?: string | null
}

type CallToActionFields = {
  actions?: unknown
  blockType: 'callToAction'
  title?: string | null
}

type FormEmbedRtFields = {
  blockType: 'formEmbed'
  buttonLabel?: string | null
  description?: string | null
  form?: unknown
  title?: string | null
}

type ExternalLinkCardFields = {
  blockType: 'externalLinkCard'
  buttonLabel?: string | null
  description?: string | null
  image?: unknown
  title?: string | null
  url?: string | null
}

type FilterLinkFields = {
  audience?: unknown
  blockType: 'filterLink'
  publicationType?: unknown
  tag?: unknown
  target?: string | null
}

type IframeEmbedFields = {
  blockType: 'iframeEmbed'
  source?: string | null
  title?: string | null
}

function internalDocToHref({ linkNode }: { linkNode: SerializedLinkNode }) {
  const doc = linkNode.fields?.doc
  const value = doc?.value
  const slug =
    value && typeof value === 'object' && 'slug' in value
      ? String((value as { slug?: string }).slug || '')
      : ''
  if (!slug) return '#'
  switch (doc?.relationTo) {
    case 'aktuality':
      return `/aktuality/${slug}`
    case 'kalendar':
      return `/kalendar/${slug}`
    case 'projekty':
      return `/projekty/${slug}`
    case 'workshopy':
      return `/workshopy/${slug}`
    case 'publikace':
      return `/publikace/${slug}`
    case 'lide':
      return `/lide/${slug}`
    case 'stranky':
      return slug === 'home' ? '/' : `/${slug}`
    default:
      return `/${slug}`
  }
}

function uploadWidth(node: SerializedUploadNode): {
  mode: 'auto' | 'px' | 'percent'
  percent: number | null
  px: number | null
} {
  const fields = node.fields as
    | {
        maxWidth?: number | null
        widthMode?: 'auto' | 'px' | 'percent' | null
        widthPercent?: number | null
      }
    | null
    | undefined
  const px =
    typeof fields?.maxWidth === 'number' && fields.maxWidth > 0 ? fields.maxWidth : null
  const percent =
    typeof fields?.widthPercent === 'number' && fields.widthPercent > 0
      ? Math.min(100, fields.widthPercent)
      : null
  // Legacy uploads only stored maxWidth → treat as px.
  const mode =
    fields?.widthMode === 'px' || fields?.widthMode === 'percent' || fields?.widthMode === 'auto'
      ? fields.widthMode
      : px
        ? 'px'
        : 'auto'
  return { mode, percent, px }
}

function UploadImage({ node }: { node: SerializedUploadNode }) {
  if (typeof node.value !== 'object' || !node.value) return null
  const uploadDoc = node.value as Media
  const alt =
    (typeof node.fields?.alt === 'string' && node.fields.alt) ||
    mediaAlt(uploadDoc) ||
    ''
  if (!uploadDoc.mimeType?.startsWith('image')) {
    const fileUrl = mediaURL(uploadDoc)
    if (!fileUrl) return null
    return (
      <a className="rt-link rt-link--file" href={fileUrl} rel="noopener noreferrer">
        {uploadDoc.filename || fileUrl}
      </a>
    )
  }

  const { mode, percent, px } = uploadWidth(node)
  const effective =
    mode === 'px' && px ? 'px' : mode === 'percent' && percent ? 'percent' : 'auto'
  const naturalWidth =
    typeof uploadDoc.width === 'number' && uploadDoc.width > 0 ? uploadDoc.width : null
  // Full-width mode: fill column but never upscale past original pixels.
  const capPx = effective === 'px' ? px : effective === 'auto' ? naturalWidth : null
  // Prefer card (~1365) for body images; hero only when display cap is very wide.
  const sizeName = capPx != null && capPx > 1400 ? 'hero' : 'card'
  const url = mediaSizeURL(uploadDoc, sizeName) || mediaURL(uploadDoc)
  if (!url) return null

  const style: CSSProperties | undefined =
    capPx != null
      ? { height: 'auto', maxWidth: `min(100%, ${capPx}px)`, width: 'auto' }
      : effective === 'percent'
        ? { height: 'auto', ['--upload-w' as string]: `${percent}%` }
        : undefined

  const credit = mediaAuthorship(uploadDoc)

  return (
    <span className="relative inline-block max-w-full">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        alt={alt}
        data-max-width={capPx ?? undefined}
        data-upload-w={effective === 'auto' ? undefined : effective}
        decoding="async"
        height={uploadDoc.height ?? undefined}
        loading="lazy"
        src={url}
        style={style}
        width={capPx ?? naturalWidth ?? undefined}
      />
      <MediaAuthorshipTag authorship={credit} />
    </span>
  )
}

function RichTextLink({
  children,
  href,
  newTab,
}: {
  children: ReactNode
  href: string
  newTab?: boolean | null
}) {
  const external = isExternalHref(href) || Boolean(newTab)
  return (
    <a
      className={external ? 'rt-link rt-link--external' : 'rt-link rt-link--internal'}
      href={href || '#'}
      rel={external ? 'noopener noreferrer' : undefined}
      target={external ? '_blank' : undefined}
    >
      {children}
    </a>
  )
}

/**
 * Lexical rich text with auto external links (new tab) + relationship embeds + block embeds.
 * ↗ prefix via `.prose-nazemi` CSS for http(s)/mailto/tel.
 */
export function NazemiRichText({ className, data, siteSlug = '', ...rest }: RichTextProps) {
  if (!data) return null

  return (
    <PayloadRichText
      {...rest}
      className={className}
      converters={({ defaultConverters }) => ({
        ...defaultConverters,
        ...LinkJSXConverter({ internalDocToHref }),
        text: (args) => {
          const base =
            typeof defaultConverters.text === 'function'
              ? defaultConverters.text(args)
              : args.node.text
          return applyTextColorState(
            args.node as { [NODE_STATE_KEY]?: Record<string, string> },
            base,
          )
        },
        relationship: ({ node }: { node: SerializedRelationshipNode }) => (
          <RichTextRelation
            relationTo={node.relationTo}
            siteSlug={siteSlug}
            value={node.value}
          />
        ),
        upload: ({ node }: { node: SerializedUploadNode }) => <UploadImage node={node} />,
        /*
         * Wrap quote children so Shift+Enter / multi-`<p>` never become flex
         * columns beside the bar (plain flex+siblings → side-by-side layout).
         */
        quote: ({ node, nodesToJSX }) => (
          <blockquote className="rt-quote">
            <div className="rt-quote__body">
              {nodesToJSX({ nodes: (node as SerializedQuoteNode).children || [] })}
            </div>
          </blockquote>
        ),
        /* Drop Payload default #ccc inline borders — `.prose-nazemi` owns table chrome. */
        table: ({ node, nodesToJSX }) => {
          const table = node as {
            children?: unknown[]
            rowStriping?: boolean
          }
          return (
            <div className="lexical-table-container overflow-x-auto">
              <table
                className="lexical-table"
                data-row-striping={table.rowStriping ? 'true' : undefined}
              >
                <tbody>{nodesToJSX({ nodes: (table.children || []) as never })}</tbody>
              </table>
            </div>
          )
        },
        tablecell: ({ node, nodesToJSX }) => {
          const cell = node as SerializedTableCellNode & { verticalAlign?: string }
          const Tag = cell.headerState > 0 ? 'th' : 'td'
          const style: CSSProperties = {}
          if (cell.backgroundColor) style.backgroundColor = cell.backgroundColor
          if (cell.verticalAlign) style.verticalAlign = cell.verticalAlign as CSSProperties['verticalAlign']
          return (
            <Tag
              className={`lexical-table-cell lexical-table-cell-header-${cell.headerState}`}
              colSpan={cell.colSpan && cell.colSpan > 1 ? cell.colSpan : undefined}
              rowSpan={cell.rowSpan && cell.rowSpan > 1 ? cell.rowSpan : undefined}
              style={Object.keys(style).length ? style : undefined}
            >
              {nodesToJSX({ nodes: cell.children || [] })}
            </Tag>
          )
        },
        blocks: {
          gallery: ({ node }: { node: SerializedBlockNode<GalleryFields> }) => (
            <div className="not-prose w-full" data-rt-block="gallery">
              <GalleryBlock
                caption={node.fields.caption}
                columns={node.fields.columns}
                images={resolveGalleryImages(node.fields.images)}
              />
            </div>
          ),
          logoStrip: ({ node }: { node: SerializedBlockNode<LogoStripFields> }) => {
            const logos = resolveLogoStripItems(node.fields)
            if (!logos.length) return null
            return (
              <div className="not-prose w-full" data-rt-block="logoStrip">
                <LogoStrip
                  align={node.fields.align === 'center' ? 'center' : 'left'}
                  logos={logos}
                  title={node.fields.title}
                />
              </div>
            )
          },
          expandingParagraph: ({
            node,
          }: {
            node: SerializedBlockNode<ExpandingParagraphFields>
          }) => {
            const summary = node.fields.summary?.trim()
            if (!summary || !node.fields.body) return null
            return (
              <ExpandingParagraph
                body={<NazemiRichText data={node.fields.body} siteSlug={siteSlug} />}
                summary={summary}
              />
            )
          },
          speakers: ({ node }: { node: SerializedBlockNode<SpeakersFields> }) => (
            <div className="not-prose w-full" data-rt-block="speakers">
              {/* Prose column embed — never homepage fullWidth (4-col) layout. */}
              <SpeakersBlockView bare block={node.fields} />
            </div>
          ),
          testimonials: ({ node }: { node: SerializedBlockNode<TestimonialsFields> }) => (
            <div className="not-prose w-full" data-rt-block="testimonials">
              <TestimonialsBlockView bare block={node.fields} />
            </div>
          ),
          /*
           * No outer `not-prose` — same trap as ExpandingParagraph: ancestor
           * not-prose kills nested .prose-nazemi (lists, headings, blockquotes).
           */
          threeColumns: ({ node }: { node: SerializedBlockNode<ThreeColumnsFields> }) => (
            <div className="w-full" data-rt-block="threeColumns">
              <ColumnsBlock
                block={{ ...node.fields, blockType: 'threeColumns' }}
                siteSlug={siteSlug}
                titleSize="h2"
                width="lg"
              />
            </div>
          ),
          callToAction: ({ node }: { node: SerializedBlockNode<CallToActionFields> }) => (
            <div className="not-prose w-full" data-rt-block="callToAction">
              <CallToActionBlockView block={node.fields} siteSlug={siteSlug} />
            </div>
          ),
          formEmbed: ({ node }: { node: SerializedBlockNode<FormEmbedRtFields> }) => (
            <div className="not-prose w-full" data-rt-block="formEmbed">
              <FormEmbedBlockView
                block={{
                  buttonLabel: node.fields.buttonLabel,
                  description: node.fields.description,
                  form: node.fields.form,
                  title: node.fields.title,
                }}
                siteSlug={siteSlug}
              />
            </div>
          ),
          externalLinkCard: ({
            node,
          }: {
            node: SerializedBlockNode<ExternalLinkCardFields>
          }) => (
            <div className="not-prose w-full" data-rt-block="externalLinkCard">
              <ExternalLinkCardView block={node.fields} />
            </div>
          ),
          filterLink: ({ node }: { node: SerializedBlockNode<FilterLinkFields> }) => (
            <div className="not-prose w-full" data-rt-block="filterLink">
              <FilterLinkBlockView block={node.fields} siteSlug={siteSlug} />
            </div>
          ),
          iframeEmbed: ({ node }: { node: SerializedBlockNode<IframeEmbedFields> }) => (
            <span className="not-prose" data-rt-block="iframeEmbed">
              <IframeEmbedBlockView block={node.fields} />
            </span>
          ),
        },
        link: ({ node, nodesToJSX }) => {
          const children = nodesToJSX({ nodes: node.children })
          let href = node.fields.url ?? ''
          if (node.fields.linkType === 'internal') {
            href = internalDocToHref({ linkNode: node })
          }
          return (
            <RichTextLink href={href} newTab={node.fields.newTab}>
              {children}
            </RichTextLink>
          )
        },
        autolink: ({ node, nodesToJSX }) => {
          const children = nodesToJSX({ nodes: node.children })
          const href = node.fields.url ?? ''
          return (
            <RichTextLink href={href} newTab={node.fields.newTab}>
              {children}
            </RichTextLink>
          )
        },
      })}
      data={data}
    />
  )
}
