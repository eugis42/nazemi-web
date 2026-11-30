import type { Metadata } from 'next'
import type { Where } from 'payload'

import { WorkshopCard } from '@/components/frontend/cards'
import { EmptyState, FilterBar, Pagination, type FilterChip } from '@/components/frontend/listing'
import { SiteShell } from '@/components/frontend/SiteShell'
import { hrefWith, queryList, toggleQueryValue, withSiteQuery } from '@/lib/content'
import {
  assertCollectionEnabled,
  getCollectionLabel,
  getCollectionSubheadline,
} from '@/lib/enabled-collections'
import {
  findTaxonomyBySlugs,
  findUsedTaxonomy,
  getListingWhere,
  getPayloadClient,
  mergeActiveTaxonomy,
  resolveSiteFromCurrentRequest,
  whereAnd,
} from '@/lib/frontend'
import { MAIN_SITE_SLUG } from '@/lib/site-context'
import { buildPageMetadata } from '@/lib/metadata'

const PAGE_SIZE = 50

/** Main mixed listing uses `mainSiteOrder`; sub-sites use Payload `_order`. */
function workshopsListSort(siteSlug: string) {
  return siteSlug === MAIN_SITE_SLUG ? 'mainSiteOrder' : '_order'
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ site?: string }>
}): Promise<Metadata> {
  const query = await searchParams
  const site = await resolveSiteFromCurrentRequest(query.site)
  return buildPageMetadata({
    doc: { title: getCollectionLabel(site, 'workshopy') },
    path: '/workshopy',
    site,
  })
}

export default async function WorkshopsPage({
  searchParams,
}: {
  searchParams: Promise<{
    audience?: string | string[]
    page?: string
    site?: string
    topic?: string | string[]
  }>
}) {
  const query = await searchParams
  const site = await resolveSiteFromCurrentRequest(query.site)
  assertCollectionEnabled(site, 'workshopy')
  const label = getCollectionLabel(site, 'workshopy')
  const subheadline = getCollectionSubheadline(site, 'workshopy')
  const payload = await getPayloadClient()
  const page = Math.max(1, Number(query.page) || 1)

  const baseWhere = await getListingWhere({
    collection: 'workshopy',
    includeCrossPosted: site.slug === 'nazemi',
    siteId: site.id,
  })

  const activeAudienceSlugs = queryList(query.audience)
  const activeTopicSlugs = queryList(query.topic)
  const [activeAudiences, activeTopics] = await Promise.all([
    findTaxonomyBySlugs({ collection: 'workshop-audiences', slugs: activeAudienceSlugs }),
    findTaxonomyBySlugs({ collection: 'tags', slugs: activeTopicSlugs }),
  ])

  const audienceFilter: Where | null = activeAudiences.length
    ? { audiences: { in: activeAudiences.map((item) => item.id) } }
    : null
  const topicFilter: Where | null = activeTopics.length
    ? { topics: { in: activeTopics.map((item) => item.id) } }
    : null

  const [usedAudiences, usedTopics, availableAudiences, availableTopics, workshops] =
    await Promise.all([
      findUsedTaxonomy({
        contentCollection: 'workshopy',
        relationCollection: 'workshop-audiences',
        relationField: 'audiences',
        where: baseWhere,
      }),
      findUsedTaxonomy({
        contentCollection: 'workshopy',
        relationCollection: 'tags',
        relationField: 'topics',
        where: baseWhere,
      }),
      findUsedTaxonomy({
        contentCollection: 'workshopy',
        relationCollection: 'workshop-audiences',
        relationField: 'audiences',
        where: whereAnd([baseWhere, topicFilter]),
      }),
      findUsedTaxonomy({
        contentCollection: 'workshopy',
        relationCollection: 'tags',
        relationField: 'topics',
        where: whereAnd([baseWhere, audienceFilter]),
      }),
      payload.find({
        collection: 'workshopy',
        depth: 2,
        limit: PAGE_SIZE,
        page,
        sort: workshopsListSort(site.slug),
        where: whereAnd([baseWhere, audienceFilter, topicFilter]),
      }),
    ])

  const audiences = mergeActiveTaxonomy(usedAudiences, activeAudiences)
  const workshopTopics = mergeActiveTaxonomy(usedTopics, activeTopics)
  const availableAudienceSlugs = new Set(availableAudiences.map((item) => item.slug))
  const availableTopicSlugs = new Set(availableTopics.map((item) => item.slug))

  const current = {
    audience: activeAudienceSlugs,
    page: query.page,
    topic: activeTopicSlugs,
  }
  const allChip: FilterChip[] = [
    {
      active: !activeAudiences.length && !activeTopics.length,
      href: hrefWith(
        '/workshopy',
        current,
        { audience: undefined, page: undefined, topic: undefined },
        site.slug,
      ),
      label: 'Všechno',
      solid: true,
    },
  ]
  const audienceChips: FilterChip[] = audiences.map((item) => {
    const active = activeAudienceSlugs.includes(item.slug)
    return {
      active,
      clearable: true,
      disabled: !active && !availableAudienceSlugs.has(item.slug),
      href: hrefWith(
        '/workshopy',
        current,
        { audience: toggleQueryValue(activeAudienceSlugs, item.slug), page: undefined },
        site.slug,
      ),
      label: item.title,
    }
  })
  const topicChips: FilterChip[] = workshopTopics.map((item) => {
    const active = activeTopicSlugs.includes(item.slug)
    return {
      active,
      clearable: true,
      disabled: !active && !availableTopicSlugs.has(item.slug),
      href: hrefWith(
        '/workshopy',
        current,
        { page: undefined, topic: toggleQueryValue(activeTopicSlugs, item.slug) },
        site.slug,
      ),
      label: item.title,
    }
  })

  return (
    <SiteShell
      breadcrumbs={[
        { href: withSiteQuery('/', site.slug), label: 'Domů' },
        { href: withSiteQuery('/workshopy', site.slug), label },
      ]}
      mainClassName="pt-content-top"
      site={site}
      stacked={false}
    >
      <div className="container section-stack">
        <section className="flex flex-col gap-grid" data-block="workshops">
          <h1 className="text-display text-ground">{label}</h1>
          {subheadline ? (
            <p className="w-full max-w-[874px] text-body-inter text-ground/80">{subheadline}</p>
          ) : null}
          <FilterBar
            ariaLabel={`Filtr ${label}`}
            primary={allChip}
            sections={[
              { label: 'Cílová skupina', chips: audienceChips },
              { label: 'Téma', chips: topicChips },
            ]}
          />
          {workshops.docs.length ? (
            <div className="grid grid-cols-1 items-start gap-grid lg:grid-cols-2 lg:items-stretch">
              {workshops.docs.map((item) => (
                <WorkshopCard item={item} key={item.id} siteSlug={site.slug} />
              ))}
            </div>
          ) : (
            <EmptyState>Pro tento filtr nemáme žádné workshopy.</EmptyState>
          )}
          <Pagination
            buildHref={(target) =>
              hrefWith('/workshopy', current, { page: target > 1 ? String(target) : undefined }, site.slug)
            }
            currentPage={workshops.page || page}
            totalPages={workshops.totalPages}
          />
        </section>
      </div>
    </SiteShell>
  )
}
