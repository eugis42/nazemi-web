import type { Where } from 'payload'
import type { Metadata } from 'next'

import { EventCard } from '@/components/frontend/cards'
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
  findUsedRelationIds,
  findUsedTaxonomy,
  getListingWhere,
  getPayloadClient,
  getSourceSites,
  mergeActiveTaxonomy,
  resolveSiteFromCurrentRequest,
  whereAnd,
} from '@/lib/frontend'
import { buildPageMetadata } from '@/lib/metadata'

const PAGE_SIZE = 9

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ site?: string }>
}): Promise<Metadata> {
  const query = await searchParams
  const site = await resolveSiteFromCurrentRequest(query.site)
  return buildPageMetadata({
    doc: { title: getCollectionLabel(site, 'kalendar') },
    path: '/kalendar',
    site,
  })
}

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string
    site?: string
    source?: string | string[]
    tag?: string | string[]
    time?: string
    workshop?: string
  }>
}) {
  const query = await searchParams
  const site = await resolveSiteFromCurrentRequest(query.site)
  assertCollectionEnabled(site, 'kalendar')
  const label = getCollectionLabel(site, 'kalendar')
  const subheadline = getCollectionSubheadline(site, 'kalendar')
  const payload = await getPayloadClient()
  const page = Math.max(1, Number(query.page) || 1)
  const past = query.time === 'past'
  const now = new Date().toISOString()

  const filters: Where[] = [
    await getListingWhere({
      collection: 'kalendar',
      includeCrossPosted: site.slug === 'nazemi',
      siteId: site.id,
    }),
    past ? { startDate: { less_than: now } } : { startDate: { greater_than_equal: now } },
  ]

  let workshopTitle: string | null = null
  if (query.workshop) {
    const workshopResult = await payload.find({
      collection: 'workshopy',
      depth: 0,
      limit: 1,
      pagination: false,
      where: {
        and: [
          await getListingWhere({ collection: 'workshopy', siteId: site.id }),
          { slug: { equals: query.workshop } },
        ],
      },
    })
    const workshop = workshopResult.docs[0]
    if (workshop) {
      workshopTitle = workshop.title
      filters.push({ workshop: { equals: workshop.id } })
    }
  }

  const listingWhere: Where = { and: filters }

  const activeTagSlugs = queryList(query.tag)
  const activeSourceSlugs = queryList(query.source)
  const [activeTags, sourceSites] = await Promise.all([
    findTaxonomyBySlugs({ collection: 'tags', slugs: activeTagSlugs }),
    getSourceSites(site.slug),
  ])
  const activeSources = sourceSites.filter((source) => activeSourceSlugs.includes(source.slug))

  const tagFilter: Where | null = activeTags.length
    ? { tags: { in: activeTags.map((tag) => tag.id) } }
    : null
  const sourceFilter: Where | null = activeSources.length
    ? { site: { in: activeSources.map((source) => source.id) } }
    : null

  const [usedTags, availableTags, availableSourceIds, events] = await Promise.all([
    findUsedTaxonomy({
      contentCollection: 'kalendar',
      relationCollection: 'tags',
      relationField: 'tags',
      where: listingWhere,
    }),
    findUsedTaxonomy({
      contentCollection: 'kalendar',
      relationCollection: 'tags',
      relationField: 'tags',
      where: whereAnd([listingWhere, sourceFilter]),
    }),
    findUsedRelationIds({
      contentCollection: 'kalendar',
      relationField: 'site',
      where: whereAnd([listingWhere, tagFilter]),
    }),
    payload.find({
      collection: 'kalendar',
      depth: 2,
      limit: PAGE_SIZE,
      page,
      sort: past ? '-startDate' : 'startDate',
      where: whereAnd([listingWhere, tagFilter, sourceFilter]),
    }),
  ])

  const tags = mergeActiveTaxonomy(usedTags, activeTags)
  const availableTagSlugs = new Set(availableTags.map((tag) => tag.slug))

  const current = {
    page: query.page,
    source: activeSourceSlugs,
    tag: activeTagSlugs,
    time: query.time,
    workshop: query.workshop,
  }
  const timeChips: FilterChip[] = [
    {
      active: !past,
      href: hrefWith('/kalendar', current, { page: undefined, time: undefined }, site.slug),
      label: 'Nadcházející',
      solid: true,
    },
    {
      active: past,
      href: hrefWith('/kalendar', current, { page: undefined, time: 'past' }, site.slug),
      label: 'Minulé',
      solid: true,
    },
  ]
  const tagChips: FilterChip[] = tags.map((tag) => {
    const active = activeTagSlugs.includes(tag.slug)
    return {
      active,
      clearable: true,
      disabled: !active && !availableTagSlugs.has(tag.slug),
      href: hrefWith(
        '/kalendar',
        current,
        { page: undefined, tag: toggleQueryValue(activeTagSlugs, tag.slug) },
        site.slug,
      ),
      label: tag.title,
    }
  })
  const sourceChips: FilterChip[] = sourceSites.map((source) => {
    const active = activeSourceSlugs.includes(source.slug)
    return {
      active,
      clearable: true,
      disabled: !active && !availableSourceIds.has(String(source.id)),
      href: hrefWith(
        '/kalendar',
        current,
        { page: undefined, source: toggleQueryValue(activeSourceSlugs, source.slug) },
        site.slug,
      ),
      label: `Události ${source.name}`,
      source: true,
    }
  })

  return (
    <SiteShell
      breadcrumbs={[
        { href: withSiteQuery('/', site.slug), label: 'Domů' },
        { href: withSiteQuery('/kalendar', site.slug), label },
      ]}
      mainClassName="pt-content-top"
      site={site}
      stacked={false}
    >
      <div className="container section-stack">
        <section className="flex flex-col gap-grid" data-block="calendar">
          <h1 className="text-display text-ground">{label}</h1>
          {subheadline ? (
            <p className="w-full max-w-[874px] text-body-inter text-ground/80">{subheadline}</p>
          ) : null}
          {workshopTitle ? (
            <p className="text-body-inter">
              Termíny workshopu <strong>{workshopTitle}</strong>{' '}
              <a
                className="underline"
                href={hrefWith('/kalendar', current, { page: undefined, workshop: undefined }, site.slug)}
              >
                Zrušit filtr
              </a>
            </p>
          ) : null}
          <FilterBar
            ariaLabel={`Filtr ${label}`}
            primary={timeChips}
            sections={[
              { label: 'Téma', chips: tagChips },
              { label: 'Zdroj', chips: sourceChips },
            ]}
          />
          {events.docs.length ? (
            <div className="grid grid-cols-1 gap-grid md:grid-cols-2 lg:grid-cols-3">
              {events.docs.map((item) => (
                <EventCard item={item} key={item.id} siteSlug={site.slug} />
              ))}
            </div>
          ) : (
            <EmptyState>Pro tento filtr nemáme žádné události.</EmptyState>
          )}
          <Pagination
            buildHref={(target) =>
              hrefWith('/kalendar', current, { page: target > 1 ? String(target) : undefined }, site.slug)
            }
            currentPage={events.page || page}
            totalPages={events.totalPages || 1}
          />
        </section>
      </div>
    </SiteShell>
  )
}
