/**
 * Copy the former single link of each pillar into its `actions` list.
 *
 * Covers the published rows and the latest version of every document (what the
 * admin edits). Older versions and draft/published state stay as they are, and
 * the former fields are not cleared. Pillars that already have actions are
 * skipped, so a second run changes nothing.
 *
 * Run after `npm run db:push`.
 *
 * Usage: npx tsx scripts/migrate-pillar-actions.ts          # dry run
 *        npx tsx scripts/migrate-pillar-actions.ts --apply  # write
 */
import 'dotenv/config'
import { createHash } from 'node:crypto'

import pg from 'pg'

const apply = process.argv.includes('--apply')

const COLLECTIONS = ['stranky', 'projekty', 'workshopy'] as const

type Pillar = {
  block_order: number
  block_path: string
  button_label: string | null
  doc_id: number
  href: string | null
  id: number | string
  link_type: 'internal' | 'external' | null
  pillar_order: number
  uuid: string
}

async function migrate(client: pg.Client, collection: string, versions: boolean): Promise<number> {
  const prefix = versions ? `_${collection}_v` : collection
  const blocks = `${prefix}_blocks_pillars`
  const pillars = `${prefix}_blocks_pillars_pillars`
  const actions = `${pillars}_actions`
  const rels = `${prefix}_rels`

  const { rows } = await client.query<Pillar>(
    `select p.id, ${versions ? 'p._uuid' : 'p.id'} as uuid, p.button_label, p.href, p.link_type,
            p._order as pillar_order, b._order as block_order, b._path as block_path,
            b._parent_id as doc_id
       from "${pillars}" p
       join "${blocks}" b on b.id = p._parent_id
       ${versions ? `join "${prefix}" v on v.id = b._parent_id and v.latest` : ''}
      where not exists (select 1 from "${actions}" a where a._parent_id = p.id)
      order by b._parent_id, b._order, p._order`,
  )

  let changed = 0
  for (const pillar of rows) {
    const path = `${pillar.block_path}.${pillar.block_order - 1}.pillars.${pillar.pillar_order - 1}`
    const internal = pillar.link_type === 'internal'
    const href = pillar.href?.trim() || null

    let relation: [string, number] | undefined
    if (internal) {
      const rel = await client.query<Record<string, unknown>>(
        `select * from "${rels}" where parent_id = $1 and path = $2 limit 1`,
        [pillar.doc_id, `${path}.reference`],
      )
      const found = Object.entries(rel.rows[0] || {}).find(
        ([column, value]) => column.endsWith('_id') && column !== 'parent_id' && value != null,
      )
      if (found) relation = [found[0], found[1] as number]
    }
    // No usable link: nothing to copy.
    if (internal ? !relation : !href) continue

    changed += 1
    const target = relation ? `${relation[0]}=${relation[1]}` : href
    console.log(
      `${actions}: document ${pillar.doc_id}, pillar ${pillar.id}: ` +
        `"${pillar.button_label || ''}" -> ${target}`,
    )
    if (!apply) continue

    const actionId = createHash('md5').update(`${pillar.uuid}:link`).digest('hex').slice(0, 24)
    const columns = ['_order', '_parent_id', 'label', 'link_type', 'href', 'variant']
    const values = [
      1,
      pillar.id,
      pillar.button_label,
      internal ? 'internal' : 'external',
      internal ? null : href,
      'outline',
    ]
    // Version rows have a serial id and keep the row id in `_uuid`.
    columns.push(versions ? '_uuid' : 'id')
    values.push(actionId)

    await client.query(
      `insert into "${actions}" (${columns.join(', ')})
       values (${values.map((_, i) => `$${i + 1}`).join(', ')})`,
      values,
    )
    if (relation) {
      await client.query(
        `insert into "${rels}" (parent_id, path, "${relation[0]}") values ($1, $2, $3)`,
        [pillar.doc_id, `${path}.actions.0.reference`, relation[1]],
      )
    }
  }
  return changed
}

async function main() {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()
  const database = await client.query<{ name: string }>('select current_database() as name')
  console.log(`Database: ${database.rows[0]?.name} (${apply ? 'apply' : 'dry run'})`)

  let total = 0
  try {
    await client.query('begin')
    for (const collection of COLLECTIONS) {
      total += await migrate(client, collection, false)
      total += await migrate(client, collection, true)
    }
    await client.query('commit')
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    await client.end()
  }

  console.log(
    apply ? `Done. Changes: ${total}` : `Dry run. Changes: ${total}. Re-run with --apply to write.`,
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
