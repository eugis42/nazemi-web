/**
 * Seed Payload `_order` for existing lide docs (per site, by name).
 * Usage: npx tsx scripts/backfill-lide-order.ts
 */
import 'dotenv/config'

import { getPayload } from 'payload'
import { generateKeyBetween } from 'payload/shared'
import config from '@payload-config'

async function main() {
  const payload = await getPayload({ config })

  const all = await payload.find({
    collection: 'lide',
    depth: 0,
    limit: 500,
    overrideAccess: true,
    pagination: false,
    sort: 'name',
  })

  const bySite = new Map<string, typeof all.docs>()
  for (const doc of all.docs) {
    const siteId =
      typeof doc.site === 'object' && doc.site && 'id' in doc.site
        ? String((doc.site as { id: number | string }).id)
        : String(doc.site ?? 'none')
    const list = bySite.get(siteId) || []
    list.push(doc)
    bySite.set(siteId, list)
  }

  let updated = 0
  for (const [, docs] of bySite) {
    const sorted = [...docs].sort((a, b) =>
      String(a.name || '').localeCompare(String(b.name || ''), 'cs'),
    )

    let key: string | null = null
    for (const doc of sorted) {
      key = generateKeyBetween(key, null)
      await payload.update({
        collection: 'lide',
        id: doc.id,
        data: { _order: key },
        draft: doc._status !== 'published',
        overrideAccess: true,
      })
      updated += 1
    }
  }

  console.log(`OK — ordered ${updated} lidé across ${bySite.size} site(s)`)
  process.exit(0)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
