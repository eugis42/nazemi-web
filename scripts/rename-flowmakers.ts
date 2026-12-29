/**
 * Fix the brand spelling to "FlowMakers" in visible content.
 *
 * Covers the published rows and the latest version of each document. Older
 * versions, draft/published state and `updated_at` are not touched. Only the
 * columns listed below are read.
 *
 * Usage: npx tsx scripts/rename-flowmakers.ts            (dry run)
 *        npx tsx scripts/rename-flowmakers.ts --apply    (write, one transaction)
 *
 * After `--apply` rebuild the derived search data:
 *        npx tsx scripts/backfill-search-fold.ts
 *        npx tsx scripts/reindex-search.ts
 */
import 'dotenv/config'

import pg from 'pg'

import {
  countFlowMakersMisspellings,
  fixFlowMakers,
  fixFlowMakersInLexical,
} from '../src/lib/flowmakers-spelling'

const meta = ['title', 'meta_title', 'description']

/** Collection main tables and their directly attached rows. */
const TEXT_COLUMNS: Record<string, string[]> = {
  stranky: [...meta, 'excerpt'],
  aktuality: [...meta, 'author_name', 'content'],
  kalendar: [...meta, 'location_name', 'location_address', 'location_city', 'content'],
  projekty: [...meta, 'excerpt'],
  workshopy: [...meta, 'excerpt', 'price', 'duration', 'group_size'],
  publikace: [...meta, 'excerpt', 'author_name', 'content'],
  lide: ['name', 'role', 'content'],
  media: ['alt', 'caption', 'authorship'],
  tags: ['title'],
  workshop_audiences: ['title'],
  publication_types: ['title'],
  prehledy: ['title'],
  site_navigace: ['title'],
  site_kontakt: ['title'],
  site_paticka: ['title'],
  sites: [
    'name',
    'meta_title',
    'description',
    'donate_cta_title',
    'donate_cta_body',
    'donate_cta_button_label',
    ...['aktuality', 'kalendar', 'lide', 'projekty', 'publikace', 'workshopy'].flatMap((c) => [
      `collection_labels_${c}_label`,
      `collection_labels_${c}_subheadline`,
    ]),
  ],
  sites_additional_colors: ['label'],
  sites_contact_details: ['title', 'note', 'legacy_plain_text'],
  sites_contact_details_address_lines: ['line'],
  sites_contact_details_extras: ['label', 'value'],
  sites_contact_details_links: ['label'],
  sites_main_menu: ['label'],
  sites_secondary_menu: ['label'],
  sites_footer_menu: ['label'],
  sites_newsletters: ['title', 'description', 'subscribe_label'],
  kalendar_ctas: ['title'],
  projekty_ctas: ['title'],
  publikace_ctas: ['title'],
  workshopy_ctas: ['title'],
  workshopy_takeaways: ['item'],
  forms: ['title', 'submit_button_label', 'confirmation_message'],
  forms_emails: ['subject', 'message'],
  forms_blocks_message: ['block_name', 'message'],
  forms_blocks_radio_options: ['label'],
  forms_blocks_select_options: ['label'],
  ...Object.fromEntries(
    ['checkbox', 'date', 'email', 'number', 'radio', 'select', 'text', 'textarea', 'workshops'].map(
      (name) => [`forms_blocks_${name}`, ['block_name', 'label', 'description']],
    ),
  ),
}

/** Layout blocks, the same for each collection that has a layout. */
const BLOCK_COLUMNS: Record<string, string[]> = {
  about: ['title'],
  about_actions: ['label'],
  about_columns: ['title', 'body'],
  call_to_action: ['title'],
  call_to_action_actions: ['label'],
  events: ['title'],
  events_actions: ['label'],
  expanding_paragraph: ['summary', 'body'],
  external_link_card: ['title', 'description', 'button_label'],
  filter_link: [],
  form_embed: ['title', 'description', 'button_label'],
  gallery: [],
  gallery_images: ['caption'],
  hero: ['subheadline'],
  hero_actions: ['label'],
  hero_segments: ['text'],
  iframe_embed: ['title'],
  logo_strip: ['title'],
  logo_strip_logos: [],
  news: ['title'],
  news_actions: ['label'],
  page_intro: ['lead'],
  pillars: ['title'],
  pillars_actions: ['label'],
  pillars_pillars: ['title', 'body', 'button_label'],
  pillars_pillars_actions: ['label'],
  projects: ['title'],
  projects_actions: ['label'],
  rich_text: ['content'],
  speakers: ['title'],
  speakers_people: ['name', 'role', 'quote'],
  testimonials: ['title'],
  testimonials_items: ['quote', 'author', 'role'],
  three_columns: ['title'],
  three_columns_columns: ['body'],
  three_columns_columns_actions: ['label'],
}
for (const collection of ['stranky', 'projekty', 'workshopy']) {
  for (const [block, columns] of Object.entries(BLOCK_COLUMNS)) {
    // block_name exists on block tables only, not on their array rows.
    TEXT_COLUMNS[`${collection}_blocks_${block}`] = ['block_name', ...columns]
  }
}

/** Version table that holds the latest version of the rows of a main table. */
function versionTableOf(table: string): { name: string; prefix: string } {
  const root = /^(stranky|aktuality|kalendar|projekty|workshopy|publikace|lide|sites)(?:_(.*))?$/.exec(
    table,
  )
  if (!root) return { name: '', prefix: '' }
  const [, collection, rest] = root
  if (!rest) return { name: `_${collection}_v`, prefix: 'version_' }
  const arrayPrefix = rest.startsWith('blocks_') ? '' : 'version_'
  return { name: `_${collection}_v_${arrayPrefix}${rest}`, prefix: '' }
}

async function main() {
  const apply = process.argv.includes('--apply')
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()
  await client.query('begin')

  try {
    const database = (await client.query('select current_database() as name')).rows[0].name
    console.log(`Database: ${database} · ${apply ? 'APPLY' : 'dry run'}`)

    const columnTypes = new Map<string, string>()
    for (const row of (
      await client.query(
        `select table_name, column_name, data_type from information_schema.columns where table_schema = 'public'`,
      )
    ).rows) {
      columnTypes.set(`${row.table_name}.${row.column_name}`, row.data_type)
    }

    const parents = new Map<string, string>(
      (
        await client.query(
          `select c.conrelid::regclass::text as child, c.confrelid::regclass::text as parent
             from pg_constraint c
             join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
            where c.contype = 'f' and a.attname = '_parent_id'`,
        )
      ).rows.map((r) => [r.child, r.parent]),
    )

    /** Join a version table up to its root and keep rows of latest versions. */
    const latestOnly = (table: string): string => {
      const joins: string[] = []
      let current = table
      let alias = 't'
      for (let depth = 0; parents.has(current); depth++) {
        const parent = parents.get(current)!
        joins.push(`join "${parent}" p${depth} on p${depth}.id = ${alias}._parent_id`)
        current = parent
        alias = `p${depth}`
      }
      return `${joins.join(' ')} where ${alias}.latest`
    }

    let total = 0
    let rows = 0

    const process_ = async (table: string, column: string, latest: boolean) => {
      const type = columnTypes.get(`${table}.${column}`)
      if (!type) return
      const result = await client.query(
        `select t.id, t."${column}" as value from "${table}" t ${latest ? latestOnly(table) : ''}
          order by t.id`,
      )
      for (const row of result.rows) {
        if (row.value == null) continue
        const isJson = type === 'jsonb'
        const fixed = isJson ? fixFlowMakersInLexical(row.value) : null
        const changes = fixed ? fixed.changes : countFlowMakersMisspellings(row.value)
        if (!changes) continue
        const next = fixed ? fixed.value : fixFlowMakers(row.value)
        const before = countFlowMakersMisspellings(row.value)
        const after = countFlowMakersMisspellings(next)
        console.log(`${table}.${column} id=${row.id}: ${before} -> ${after}`)
        total += changes
        rows += 1
        if (apply) {
          await client.query(`update "${table}" set "${column}" = $1 where id = $2`, [
            isJson ? JSON.stringify(next) : next,
            row.id,
          ])
        }
      }
    }

    for (const [table, columns] of Object.entries(TEXT_COLUMNS)) {
      const version = versionTableOf(table)
      for (const column of columns) {
        await process_(table, column, false)
        if (version.name) await process_(version.name, `${version.prefix}${column}`, true)
      }
    }

    await client.query(apply ? 'commit' : 'rollback')
    console.log(`Changes: ${total} in ${rows} values${apply ? '' : ' (nothing written)'}`)
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    await client.end()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
