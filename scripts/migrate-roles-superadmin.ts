/**
 * One-off (3-role split): every existing `admin` becomes `superadmin`.
 * Run once per env after `npm run db:push`: npx tsx scripts/migrate-roles-superadmin.ts
 */
import 'dotenv/config'

import { getPayload } from 'payload'

import config from '../src/payload.config'

const payload = await getPayload({ config })
const { docs } = await payload.update({
  collection: 'users',
  data: { role: 'superadmin' },
  overrideAccess: true,
  where: { role: { equals: 'admin' } },
})
console.log(`Promoted ${docs.length} admin(s) → superadmin:`, docs.map((d) => d.email).join(', ') || '—')
process.exit(0)
