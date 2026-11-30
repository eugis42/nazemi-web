/**
 * Upload per-site favicon SVG + Apple Touch PNG and attach to Sites branding.
 * Assets live in public/seed/: favicon-{slug}.svg, apple-touch-{slug}.png
 * Usage: pnpm exec tsx scripts/populate-site-favicons.ts
 */
import 'dotenv/config'

import { getPayload } from 'payload'

import config from '@payload-config'
import { upsertMedia } from '../src/seed/utils'

const SITE_FAVICONS = [
  { slug: 'nazemi', label: 'NaZemi' },
  { slug: 'nanebi', label: 'NaNebi' },
  { slug: 'flowmakers', label: 'Flowmakers' },
] as const

async function main() {
  const payload = await getPayload({ config })

  for (const { slug, label } of SITE_FAVICONS) {
    const [icon, apple] = await Promise.all([
      upsertMedia({
        alt: `Favicon ${label} (SVG)`,
        file: `favicon-${slug}.svg`,
        payload,
      }),
      upsertMedia({
        alt: `Apple Touch Icon ${label}`,
        file: `apple-touch-${slug}.png`,
        payload,
      }),
    ])

    const sites = await payload.find({
      collection: 'sites',
      depth: 0,
      draft: true,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      where: { slug: { equals: slug } },
    })

    const site = sites.docs[0]
    if (!site) {
      payload.logger.warn({ msg: `Site slug=${slug} not found — skip` })
      continue
    }

    const favicon = {
      appleTouchIcon: apple.id,
      icon: icon.id,
    }

    await payload.update({
      id: site.id,
      collection: 'sites',
      data: { favicon },
      draft: false,
      overrideAccess: true,
    })

    await payload.update({
      id: site.id,
      collection: 'sites',
      data: { favicon },
      draft: true,
      overrideAccess: true,
    })

    payload.logger.info({
      msg: `Favicon attached to ${slug}`,
      siteId: site.id,
      iconId: icon.id,
      appleId: apple.id,
      iconUrl: icon.url,
      appleUrl: apple.url,
      appleSize:
        typeof apple.width === 'number' && typeof apple.height === 'number'
          ? `${apple.width}×${apple.height}`
          : undefined,
    })
  }

  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
