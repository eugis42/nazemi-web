import { postgresAdapter } from '@payloadcms/db-postgres'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { formBuilderPlugin } from '@payloadcms/plugin-form-builder'
import { searchPlugin } from '@payloadcms/plugin-search'
import { cs } from '@payloadcms/translations/languages/cs'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Aktuality } from './collections/Aktuality'
import { Kalendar } from './collections/Kalendar'
import { Lide } from './collections/Lide'
import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Projekty } from './collections/Projekty'
import { Publikace } from './collections/Publikace'
import { Prehledy } from './collections/Prehledy'
import { Sites } from './collections/Sites'
import { Stranky } from './collections/Stranky'
import {
  PublicationTypes,
  Tags,
  WorkshopAudiences,
} from './collections/Tags'
import { Workshopy } from './collections/Workshopy'
import { legacyBlocks } from './blocks/allBlocks'
import { searchBeforeSync } from './search/beforeSync'
import { searchExtraFields } from './search/fields'
import { searchDefaultPriorities } from './search/priorities'
import { SiteKontakt, SiteNavigace, SitePaticka } from './collections/SiteSettingsNav'
import {
  authenticated,
  editorOrAdmin,
  searchIndexAccess,
} from './access/roles'
import { siteField } from './fields/shared'
import {
  ADMIN_NAV_ADMINISTRATION,
  ADMIN_NAV_FORMS,
} from './lib/admin-nav-groups'
import { diacriticAdminSearchPlugin } from './lib/diacritic-admin-search'
import { assignFormFieldKeysBeforeChange } from './hooks/form-field-keys'
import { nazemiFormBuilderFields } from './lib/form-builder-field-blocks'
import { nazemiFormBeforeEmail } from './lib/form-email-defaults'
import { withFormSubmissionFields } from './lib/form-submission-fields'
import { withNestedLexicalEditor } from './lib/form-builder-fields'
import { nazemiLexicalEditor } from './lib/lexical-editor'
import { reorderFormsNavPlugin } from './lib/reorder-forms-nav'
import { getScopedBaseFilter } from './lib/site-context'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const smtpHost = process.env.SMTP_HOST?.trim()
const smtpPort = Number(process.env.SMTP_PORT || 587)

const payloadSecret = process.env.PAYLOAD_SECRET?.trim() || ''
if (payloadSecret.length < 32) {
  throw new Error(
    'PAYLOAD_SECRET must be set to a random string of at least 32 characters (see .env.example).',
  )
}

const publicServerUrl = process.env.NEXT_PUBLIC_SERVER_URL?.trim() || ''

/** Origins allowed to use cookie auth (POST/PATCH). sanitize also pushes serverURL. */
function csrfOrigins(serverUrl: string): string[] {
  if (!serverUrl) return []
  let host: string
  try {
    host = new URL(serverUrl).host
  } catch {
    return [serverUrl]
  }
  const apex = host.replace(/^www\./, '')
  const origins = new Set<string>([
    `https://${apex}`,
    `https://www.${apex}`,
    // Sub-sites (hostingMode=subdomain) post from their own Origin.
    `https://nanebi.${apex}`,
    `https://flowmakers.${apex}`,
  ])
  // Keep legacy staging origin during cutover if still baked somewhere.
  if (apex === 'nazemi.cz') origins.add('https://novy.nazemi.cz')
  return [...origins]
}

export default buildConfig({
  // Legacy blocks kept out of the Add Block drawer but still resolvable in admin.
  blocks: legacyBlocks,
  // Public URL in production (cookies / absolute URLs). Local: leave unset.
  serverURL: publicServerUrl || undefined,
  // Cookie JWT ignored on mutating requests when Origin ∉ csrf → logout/save 403/400.
  csrf: csrfOrigins(publicServerUrl),
  email: smtpHost
    ? nodemailerAdapter({
        defaultFromAddress: process.env.SMTP_FROM || 'web@nazemi.cz',
        defaultFromName: process.env.SMTP_FROM_NAME || 'NaZemi',
        transportOptions: {
          host: smtpHost,
          port: smtpPort,
          // 465 = implicit TLS; 587 = STARTTLS. No auth — Gmail relay allowlists the server IP.
          // Gmail rejects EHLO without a FQDN; os.hostname() on this VPS is "vps".
          name:
            process.env.NEXT_PUBLIC_SERVER_URL?.replace(/^https?:\/\//, '').split('/')[0] ||
            'nazemi.cz',
          requireTLS: smtpPort !== 465,
          secure: smtpPort === 465,
        },
      })
    : undefined,
  admin: {
    // Local only — never set PAYLOAD_AUTO_LOGIN in staging/prod.
    autoLogin:
      process.env.NODE_ENV !== 'production' && process.env.PAYLOAD_AUTO_LOGIN === 'true'
        ? {
            email: 'admin@nazemi.local',
            password: 'payload-demo-password',
          }
        : false,
    dateFormat: 'd. M. yyyy, HH:mm',
    user: Users.slug,
    components: {
      beforeNav: ['/components/admin/SiteContextNav#SiteContextNav'],
      providers: ['/components/admin/AdminHelpProvider#AdminHelpProvider'],
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [
    // 1. Obsah webu [site]
    Stranky,
    Aktuality,
    Kalendar,
    Projekty,
    Workshopy,
    Publikace,
    Lide,
    Prehledy,
    // 2. Nastavení webu [site]
    SiteNavigace,
    SiteKontakt,
    SitePaticka,
    // 3. Média (global)
    Media,
    // 4. Kategorizace obsahu (global)
    Tags,
    WorkshopAudiences,
    PublicationTypes,
    // 5. Administrace (global)
    Sites,
    Users,
  ],
  editor: nazemiLexicalEditor,
  i18n: {
    fallbackLanguage: 'cs',
    supportedLanguages: {
      cs,
    },
  },
  secret: payloadSecret,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL || '',
    },
    // Default off: Drizzle "create vs rename" prompts hang Next.js (no TTY).
    // Run `npm run db:push` once after schema changes.
    push: process.env.PAYLOAD_DATABASE_PUSH === 'true',
  }),
  sharp,
  plugins: [
    diacriticAdminSearchPlugin(),
    formBuilderPlugin({
      beforeEmail: nazemiFormBeforeEmail,
      fields: nazemiFormBuilderFields(),
      formOverrides: {
        access: {
          create: editorOrAdmin,
          delete: editorOrAdmin,
          read: () => true,
          update: editorOrAdmin,
        },
        admin: {
          baseFilter: getScopedBaseFilter(),
          group: ADMIN_NAV_FORMS,
        },
        fields: ({ defaultFields }) => [
          siteField,
          // Nested editor — root Lexical has formEmbed → would recurse forever.
          // emails[]: field-level read locked (H1) via withFormEmailDefaults.
          ...defaultFields.map(withNestedLexicalEditor),
        ],
        hooks: {
          beforeChange: [assignFormFieldKeysBeforeChange],
        },
        labels: {
          plural: 'Formuláře',
          singular: 'Formulář',
        },
      },
      formSubmissionOverrides: {
        // Public create only via gated `/api/form-submit` (Local API + overrideAccess).
        access: {
          create: () => false,
          delete: editorOrAdmin,
          read: authenticated,
          update: () => false,
        },
        admin: {
          group: ADMIN_NAV_FORMS,
        },
        fields: ({ defaultFields }) => withFormSubmissionFields(defaultFields),
        labels: {
          plural: 'Odpovědi a poptávky',
          singular: 'Odpověď / poptávka',
        },
      },
      redirectRelationships: ['stranky'],
    }),
    // After formBuilder — place Formuláře group under Obsah webu in the sidebar.
    reorderFormsNavPlugin,
    searchPlugin({
      beforeSync: searchBeforeSync,
      collections: ['stranky', 'aktuality', 'kalendar', 'projekty', 'workshopy', 'publikace'],
      defaultPriorities: searchDefaultPriorities,
      deleteDrafts: true,
      searchOverrides: {
        access: searchIndexAccess,
        admin: {
          group: ADMIN_NAV_ADMINISTRATION,
        },
        fields: ({ defaultFields }) => searchExtraFields(defaultFields),
        labels: {
          plural: 'Vyhledávání',
          singular: 'Výsledek vyhledávání',
        },
      },
      syncDrafts: false,
    }),
  ],
})
