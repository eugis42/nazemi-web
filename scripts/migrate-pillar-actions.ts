/**
 * Move the former single link of each pillar into its `actions` list.
 *
 * The link is copied into `actions` and the former fields of that row are emptied
 * in the same transaction, so removing all buttons later does not bring the
 * hidden link back. Pillars that already have actions only get the former fields
 * emptied. A pillar with no actions and no usable link is left as it is.
 *
 * Covers the published rows and the latest version of every document (what the
 * admin edits). Older versions and draft/published state stay as they are. A
 * second run changes nothing.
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
  has_actions: boolean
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
            b._parent_id as doc_id,
            exists (select 1 from "${actions}" a where a._parent_id = p.id) as has_actions
       from "${pillars}" p
       join "${blocks}" b on b.id = p._parent_id
       ${versions ? `join "${prefix}" v on v.id = b._parent_id and v.latest` : ''}
      order by b._parent_id, b._order, p._order`,
  )

  let changed = 0
  for (const pillar of rows) {
    const path = `${pillar.block_path}.${pillar.block_order - 1}.pillars.${pillar.pillar_order - 1}`
    const internal = pillar.link_type === 'internal'
    const href = pillar.href?.trim() || null

    const rel = await client.query<Record<string, unknown>>(
      `select * from "${rels}" where parent_id = $1 and path = $2 limit 1`,
      [pillar.doc_id, `${path}.reference`],
    )
    const found = Object.entries(rel.rows[0] || {}).find(
      ([column, value]) => column.endsWith('_id') && column !== 'parent_id' && value != null,
    )
    const relation = internal && found ? ([found[0], found[1] as number] as const) : undefined

    const copy = !pillar.has_actions && Boolean(internal ? relation : href)
    const filled =
      pillar.button_label != null || pillar.href != null || internal || rel.rows.length > 0
    // Empty only what was copied just now or is already replaced by actions.
    if (!copy && !(pillar.has_actions && filled)) continue

    changed += 1
    const target = relation ? `${relation[0]}=${relation[1]}` : href
    console.log(
      `${pillars}: document ${pillar.doc_id}, pillar ${pillar.id}: ` +
        (copy
          ? `copy "${pillar.button_label || ''}" -> ${target}, empty former fields`
          : 'empty former fields'),
    )
    if (!apply) continue

    if (copy) {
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
    await client.query(`delete from "${rels}" where parent_id = $1 and path = $2`, [
      pillar.doc_id,
      `${path}.reference`,
    ])
    await client.query(
      `update "${pillars}" set button_label = null, href = null, link_type = default where id = $1`,
      [pillar.id],
    )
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
