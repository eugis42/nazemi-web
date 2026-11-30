import type { Aktuality, Kalendar, Site } from '@/payload-types'
import {
  AboutBlock,
  EventsGrid,
  HeroBlock,
  NewsGrid,
  ProjectsBlock,
  ColumnsBlock,
  SpeakersBlockView,
  TestimonialsBlockView,
  type ContentBlock,
} from '@/components/frontend/BlockRenderers'
import { CallToActionBlockView } from '@/components/frontend/CallToActionBlock'
import { ExpandingParagraph } from '@/components/frontend/ExpandingParagraph'
import { ExternalLinkCardView } from '@/components/frontend/ExternalLinkCard'
import { FilterLinkBlockView } from '@/components/frontend/FilterLinkBlock'
import { FormEmbedBlockView } from '@/components/frontend/FormEmbedBlock'
import { IframeEmbedBlockView } from '@/components/frontend/IframeEmbedBlock'
import { GalleryBlock } from '@/components/frontend/GalleryBlock'
import { LogoStrip } from '@/components/frontend/LogoStrip'
import { resolveLogoStripItems } from '@/lib/logo-strip'
import { NazemiRichText } from '@/components/frontend/NazemiRichText'
import { PillarsBlock } from '@/components/frontend/PillarsBlock'
import { resolveBlockActions } from '@/lib/block-actions'
import { getCollectionLabel } from '@/lib/enabled-collections'
import { getListingWhere, getPayloadClient } from '@/lib/frontend'
import { resolveGalleryImages } from '@/lib/gallery'

export { PageBlocks, WorkshopContentBlocks } from '@/components/frontend/BlockRenderers'

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

export async function HomepageBlocks({
  blocks,
  site,
}: {
  blocks?: ContentBlock[] | null
  site: Site
}) {
  if (!blocks?.length) return null

  // Parallel data fetches for events/news (and any future async blocks).
  const rendered = (
    await Promise.all(
      blocks.map(async (block, index) => {
        const key = block.id || `${block.blockType}-${index}`
        switch (block.blockType) {
          case 'hero':
            return (
              <HeroBlock
                key={key}
                block={block}
                narrow={site.siteType === 'subsite'}
                siteSlug={site.slug}
              />
            )
          case 'events':
            return renderEvents({ key, block, site })
          case 'pillars':
            return <PillarsBlock key={key} block={block} siteSlug={site.slug} />
          case 'news':
            return renderNews({ key, block, site })
          case 'projects':
            return <ProjectsBlock key={key} block={block} siteSlug={site.slug} />
          case 'about':
            return <AboutBlock key={key} block={block} siteSlug={site.slug} />
          case 'threeColumns':
            return <ColumnsBlock key={key} block={block} siteSlug={site.slug} />
          case 'richText':
            if (!block.content) return null
            return (
              <div className="prose-nazemi mx-auto w-full max-w-[874px]" key={key}>
                <NazemiRichText data={block.content as never} siteSlug={site.slug} />
              </div>
            )
          case 'expandingParagraph':
            if (!block.body || !block.summary) return null
            return (
              <div
                className="mx-auto w-full max-w-[874px]"
                data-block="expandingParagraph"
                key={key}
              >
                <ExpandingParagraph
                  body={<NazemiRichText data={block.body as never} siteSlug={site.slug} />}
                  summary={String(block.summary)}
                />
              </div>
            )
          case 'gallery':
            return (
              <GalleryBlock
                caption={block.caption ? String(block.caption) : null}
                columns={(block.columns as '1' | '2' | '3' | null) || '2'}
                images={resolveGalleryImages(block.images)}
                key={key}
              />
            )
          case 'logoStrip':
            return (
              <LogoStrip
                align={(block as { align?: string | null }).align === 'center' ? 'center' : 'left'}
                key={key}
                logos={resolveLogoStripItems(block)}
                title={block.title ? String(block.title) : null}
              />
            )
          case 'speakers':
            return <SpeakersBlockView bare block={block} fullWidth key={key} />
          case 'testimonials':
            return <TestimonialsBlockView bare block={block} fullWidth key={key} />
          case 'callToAction':
            return <CallToActionBlockView block={block} key={key} siteSlug={site.slug} />
          case 'formEmbed':
            return <FormEmbedBlockView block={block} key={key} siteSlug={site.slug} />
          case 'externalLinkCard':
            return (
              <div className="mx-auto w-full max-w-[874px]" key={key}>
                <ExternalLinkCardView block={block} />
              </div>
            )
          case 'filterLink':
            return (
              <div className="mx-auto w-full max-w-[874px]" key={key}>
                <FilterLinkBlockView block={block} site={site} siteSlug={site.slug} />
              </div>
            )
          case 'iframeEmbed':
            return (
              <div className="mx-auto w-full max-w-[874px]" key={key}>
                <IframeEmbedBlockView block={block} />
              </div>
            )
          default:
            return null
        }
      }),
    )
  ).filter(Boolean)

  return <div className="container section-stack">{rendered}</div>
}

async function renderEvents({
  block,
  key,
  site,
}: {
  block: ContentBlock
  key: string
  site: Site
}) {
  const payload = await getPayloadClient()
  const selection = (block.selection as string) || 'auto'
  const limit = clamp(typeof block.limit === 'number' ? block.limit : 3, 3, 6)
  let items: Kalendar[] = []

  if (selection === 'manual' && Array.isArray(block.items)) {
    const ids = block.items
      .map((item) => (typeof item === 'object' && item !== null ? item.id : item))
      .filter((id): id is number | string => id !== null && id !== undefined && id !== '')
      .slice(0, 6)
    if (ids.length) {
      const result = await payload.find({
        collection: 'kalendar',
        depth: 1,
        limit: ids.length,
        pagination: false,
        where: {
          and: [
            { id: { in: ids } },
            await getListingWhere({
              collection: 'kalendar',
              includeCrossPosted: site.slug === 'nazemi',
              siteId: site.id,
            }),
          ],
        },
      })
      const byId = new Map(result.docs.map((doc) => [String(doc.id), doc]))
      items = ids
        .map((id) => byId.get(String(id)))
        .filter((doc): doc is Kalendar => Boolean(doc))
    }
  } else {
    const result = await payload.find({
      collection: 'kalendar',
      depth: 1,
      limit,
      sort: 'startDate',
      where: {
        and: [
          await getListingWhere({
            collection: 'kalendar',
            includeCrossPosted: site.slug === 'nazemi',
            siteId: site.id,
          }),
          {
            startDate: {
              greater_than_equal: new Date().toISOString(),
            },
          },
        ],
      },
    })
    items = result.docs
  }

  const actions = resolveBlockActions({
    actionHref: block.actionHref as string | undefined,
    actionLabel: block.actionLabel as string | undefined,
    actions: block.actions as never,
    defaultHref: '/kalendar',
    defaultLabel: 'Všechny události',
    siteSlug: site.slug,
  })

  return (
    <EventsGrid
      actions={actions}
      items={items}
      key={key}
      siteSlug={site.slug}
      title={(block.title as string) || 'Co se děje v NaZemi'}
    />
  )
}

async function renderNews({
  block,
  key,
  site,
}: {
  block: ContentBlock
  key: string
  site: Site
}) {
  const payload = await getPayloadClient()
  const selection = (block.selection as string) || 'auto'
  const limit = clamp(typeof block.limit === 'number' ? block.limit : 3, 3, 6)
  let items: Aktuality[] = []

  if (selection === 'manual' && Array.isArray(block.items)) {
    const ids = block.items
      .map((item) => (typeof item === 'object' && item !== null ? item.id : item))
      .filter((id): id is number | string => id !== null && id !== undefined && id !== '')
      .slice(0, 6)
    if (ids.length) {
      const result = await payload.find({
        collection: 'aktuality',
        depth: 1,
        limit: ids.length,
        pagination: false,
        where: {
          and: [
            { id: { in: ids } },
            await getListingWhere({
              collection: 'aktuality',
              includeCrossPosted: site.slug === 'nazemi',
              siteId: site.id,
            }),
          ],
        },
      })
      const byId = new Map(result.docs.map((doc) => [String(doc.id), doc]))
      items = ids
        .map((id) => byId.get(String(id)))
        .filter((doc): doc is Aktuality => Boolean(doc))
    }
  } else {
    const result = await payload.find({
      collection: 'aktuality',
      depth: 1,
      limit,
      sort: '-publishedAt',
      where: await getListingWhere({
        collection: 'aktuality',
        includeCrossPosted: site.slug === 'nazemi',
        siteId: site.id,
      }),
    })
    items = result.docs
  }

  const actions = resolveBlockActions({
    actionHref: block.actionHref as string | undefined,
    actionLabel: block.actionLabel as string | undefined,
    actions: block.actions as never,
    defaultHref: '/aktuality',
    defaultLabel: `Všechny ${getCollectionLabel(site, 'aktuality').toLocaleLowerCase('cs')}`,
    siteSlug: site.slug,
  })

  return (
    <NewsGrid
      actions={actions}
      items={items}
      key={key}
      siteSlug={site.slug}
      title={(block.title as string) || getCollectionLabel(site, 'aktuality')}
    />
  )
}
