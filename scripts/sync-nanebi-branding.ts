/**
 * Upsert NaNebi logo + primaryColor on DATABASE_URL.
 * Prefers media/nanebilogo.svg; falls back to public/seed/nanebilogo.svg.
 *
 * Usage:
 *   pnpm exec tsx scripts/sync-nanebi-branding.ts
 */
import 'dotenv/config'

import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'

import { getPayload } from 'payload'

import config from '@payload-config'
import { seedAssetsDir, upsertMedia } from '../src/seed/utils'

const PRIMARY = process.env.NANEBI_PRIMARY_COLOR?.trim() || '#3D58D7'
const SRC_CANDIDATES = [
  path.resolve(process.cwd(), 'media/nanebilogo.svg'),
  path.resolve(process.cwd(), 'public/seed/nanebilogo.svg'),
]

async function main() {
  const src = SRC_CANDIDATES.find((p) => existsSync(p))
  if (!src) {
    throw new Error(`NaNebi logo not found. Tried: ${SRC_CANDIDATES.join(', ')}`)
  }

  mkdirSync(seedAssetsDir, { recursive: true })
  const seedLogo = path.join(seedAssetsDir, 'nanebilogo.svg')
  if (path.resolve(src) !== path.resolve(seedLogo)) {
    copyFileSync(src, seedLogo)
  }

  const payload = await getPayload({ config })
  const logo = await upsertMedia({
    alt: 'NaNebi logo',
    file: 'nanebilogo.svg',
    payload,
  })

  const sites = await payload.find({
    collection: 'sites',
    depth: 0,
    draft: true,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: { slug: { equals: 'nanebi' } },
  })
  const site = sites.docs[0]
  if (!site) throw new Error('Site slug=nanebi not found')

  const data = {
    logo: logo.id,
    primaryColor: PRIMARY,
  }

  await payload.update({
    id: site.id,
    collection: 'sites',
    data,
    draft: false,
    overrideAccess: true,
  })
  await payload.update({
    id: site.id,
    collection: 'sites',
    data,
    draft: true,
    overrideAccess: true,
  })

  payload.logger.info({
    msg: 'NaNebi branding updated',
    siteId: site.id,
    logoId: logo.id,
    primaryColor: PRIMARY,
  })
  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
