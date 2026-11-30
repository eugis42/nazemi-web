import type { Where } from 'payload'
import type { Metadata } from 'next'

import { BookCard } from '@/components/frontend/cards'
import { ListingSortControl } from '@/components/frontend/ListingSortControl'
import {
  EmptyState,
  FilterBar,
  Pagination,
  type BreadcrumbItem,
  type FilterChip,
} from '@/components/frontend/listing'
import { SiteShell } from '@/components/frontend/SiteShell'
import {
  hrefWith,
  menuParentForHref,
  queryList,
  toggleQueryValue,
  withSiteQuery,
} from '@/lib/content'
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
import {
  PUBLIKACE_ORDER_OPTIONS,
  publikaceOrderQueryValue,
  resolvePublikaceOrder,
} from '@/lib/listing-sort'
import { buildPageMetadata } from '@/lib/metadata'

const PAGE_SIZE = 16
const METODIKY_SLUG = 'metodika'

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ site?: string }>
}): Promise<Metadata> {
  const query = await searchParams
  const site = await resolveSiteFromCurrentRequest(query.site)
  return buildPageMetadata({
    doc: { title: getCollectionLabel(site, 'publikace') },
    path: '/publikace',
    site,
  })
}

export default async function PublikacePage({
  searchParams,
}: {
  searchParams: Promise<{
    filter?: string | string[]
    order?: string | string[]
    page?: string
    site?: string
    topic?: string | string[]
  }>
}) {
  const query = await searchParams
  const site = await resolveSiteFromCurrentRequest(query.site)
  assertCollectionEnabled(site, 'publikace')
  const collectionLabel = getCollectionLabel(site, 'publikace')
  const subheadline = getCollectionSubheadline(site, 'publikace')
  const payload = await getPayloadClient()
  const page = Math.max(1, Number(query.page) || 1)
  const order = resolvePublikaceOrder(query.order)
  const orderQuery = publikaceOrderQueryValue(order.value)

  const baseWhere = await getListingWhere({
    collection: 'publikace',
    includeCrossPosted: site.slug === 'nazemi',
    siteId: site.id,
  })

  const activeTypeSlugs = queryList(query.filter)
  const activeTopicSlugs = queryList(query.topic)
  const [activeTypes, activeTopics] = await Promise.all([
    findTaxonomyBySlugs({ collection: 'publication-types', slugs: activeTypeSlugs }),
    findTaxonomyBySlugs({ collection: 'tags', slugs: activeTopicSlugs }),
  ])

  const typeFilter: Where | null = activeTypes.length
    ? { types: { in: activeTypes.map((type) => type.id) } }
    : null
  const topicFilter: Where | null = activeTopics.length
    ? { topics: { in: activeTopics.map((topic) => topic.id) } }
    : null

  const [usedTypes, usedTopics, availableTypes, availableTopics, publications] = await Promise.all([
    findUsedTaxonomy({
      contentCollection: 'publikace',
      relationCollection: 'publication-types',
      relationField: 'types',
      where: baseWhere,
    }),
    findUsedTaxonomy({
      contentCollection: 'publikace',
      relationCollection: 'tags',
      relationField: 'topics',
      where: baseWhere,
    }),
    findUsedTaxonomy({
      contentCollection: 'publikace',
      relationCollection: 'publication-types',
      relationField: 'types',
      where: whereAnd([baseWhere, topicFilter]),
    }),
    findUsedTaxonomy({
      contentCollection: 'publikace',
      relationCollection: 'tags',
      relationField: 'topics',
      where: whereAnd([baseWhere, typeFilter]),
    }),
    payload.find({
      collection: 'publikace',
      depth: 2,
      limit: PAGE_SIZE,
      page,
      sort: order.sort,
      where: whereAnd([baseWhere, typeFilter, topicFilter]),
    }),
  ])

  const types = mergeActiveTaxonomy(usedTypes, activeTypes)
  const publicationTopics = mergeActiveTaxonomy(usedTopics, activeTopics)
  const availableTypeSlugs = new Set(availableTypes.map((type) => type.slug))
  const availableTopicSlugs = new Set(availableTopics.map((topic) => topic.slug))

  const isMetodiky = activeTypeSlugs.length === 1 && activeTypeSlugs[0] === METODIKY_SLUG
  const heading = isMetodiky ? 'Metodiky' : collectionLabel
  const listingHref = isMetodiky ? `/publikace?filter=${METODIKY_SLUG}` : '/publikace'

  const current = {
    filter: activeTypeSlugs,
    order: orderQuery,
    page: query.page,
    topic: activeTopicSlugs,
  }
  const allChip: FilterChip[] = [
    {
      active: !activeTypes.length && !activeTopics.length,
      href: hrefWith(
        '/publikace',
        current,
        { filter: undefined, page: undefined, topic: undefined },
        site.slug,
      ),
      label: 'Všechno',
      solid: true,
    },
  ]
  const typeChips: FilterChip[] = types.map((type) => {
    const active = activeTypeSlugs.includes(type.slug)
    return {
      active,
      clearable: true,
      disabled: !active && !availableTypeSlugs.has(type.slug),
      href: hrefWith(
        '/publikace',
        current,
        { filter: toggleQueryValue(activeTypeSlugs, type.slug), page: undefined },
        site.slug,
      ),
      label: type.title,
    }
  })
  const topicChips: FilterChip[] = publicationTopics.map((topic) => {
    const active = activeTopicSlugs.includes(topic.slug)
    return {
      active,
      clearable: true,
      disabled: !active && !availableTopicSlugs.has(topic.slug),
      href: hrefWith(
        '/publikace',
        current,
        { page: undefined, topic: toggleQueryValue(activeTopicSlugs, topic.slug) },
        site.slug,
      ),
      label: topic.title,
    }
  })
  const sortOptions = PUBLIKACE_ORDER_OPTIONS.map((option) => ({
    href: hrefWith(
      '/publikace',
      current,
      {
        order: publikaceOrderQueryValue(option.value),
        page: undefined,
      },
      site.slug,
    ),
    label: option.label,
    value: option.value,
  }))
  const sortCurrent =
    sortOptions.find((option) => option.value === order.value) || sortOptions[0]

  const menuMatch = menuParentForHref(site.mainMenu, listingHref)
  const breadcrumbs: BreadcrumbItem[] = [
    { href: withSiteQuery('/', site.slug), label: 'Domů' },
    ...(menuMatch
      ? [
          { href: withSiteQuery(menuMatch.parent.href, site.slug), label: menuMatch.parent.label },
          {
            href: withSiteQuery(listingHref, site.slug),
            label: heading,
            siblings: menuMatch.siblings.map((sibling) => ({
              href: withSiteQuery(sibling.href, site.slug),
              label: sibling.label,
            })),
          },
        ]
      : [{ href: withSiteQuery(listingHref, site.slug), label: heading }]),
  ]

  return (
    <SiteShell breadcrumbs={breadcrumbs} mainClassName="pt-content-top" site={site} stacked={false}>
      <div className="container section-stack">
        <section className="flex flex-col gap-grid" data-block="publications">
          <h1 className="text-display text-ground">{heading}</h1>
          {subheadline && !isMetodiky ? (
            <p className="w-full max-w-[874px] text-body-inter text-ground/80">{subheadline}</p>
          ) : null}
          <FilterBar
            ariaLabel={`Filtr ${collectionLabel}`}
            primary={allChip}
            sections={[
              { label: 'Typ publikace', chips: typeChips },
              { label: 'Téma', chips: topicChips },
            ]}
            trailing={<ListingSortControl current={sortCurrent} options={sortOptions} />}
          />
          {publications.docs.length ? (
            <div className="grid min-w-0 grid-cols-1 items-start gap-x-8 gap-y-20 sm:grid-cols-2 sm:items-stretch lg:grid-cols-3 xl:grid-cols-4 xl:gap-x-10 xl:gap-y-24">
              {publications.docs.map((item) => (
                <BookCard item={item} key={item.id} siteSlug={site.slug} />
              ))}
            </div>
          ) : (
            <EmptyState>Pro tento filtr nemáme žádné publikace.</EmptyState>
          )}
          <Pagination
            buildHref={(target) =>
              hrefWith('/publikace', current, { page: target > 1 ? String(target) : undefined }, site.slug)
            }
            currentPage={publications.page || page}
            totalPages={publications.totalPages || 1}
          />
        </section>
      </div>
    </SiteShell>
  )
}
