import type { CollectionConfig } from 'payload'

import { adminOnlyField, isSuperadmin, usersAccess } from '@/access/roles'
import { ADMIN_NAV_ADMINISTRATION } from '@/lib/admin-nav-groups'

const authCookiesSecure = (process.env.NEXT_PUBLIC_SERVER_URL || '').startsWith('https://')

export const Users: CollectionConfig = {
  slug: 'users',
  access: usersAccess,
  admin: {
    defaultColumns: ['name', 'email', 'role'],
    group: ADMIN_NAV_ADMINISTRATION,
    useAsTitle: 'email',
  },
  auth: {
    cookies: {
      sameSite: 'Lax',
      // Local http admin needs Secure=false; prod HTTPS forces Secure.
      secure: authCookiesSecure,
    },
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      label: 'Jméno',
      required: true,
    },
    {
      name: 'role',
      type: 'select',
      defaultValue: 'editor',
      label: 'Role',
      options: [
        {
          label: 'Superadministrátor',
          value: 'superadmin',
        },
        {
          label: 'Administrátor',
          value: 'admin',
        },
        {
          label: 'Editor',
          value: 'editor',
        },
      ],
      required: true,
      access: {
        // No req.user = create-first-user screen.
        create: (args) => !args.req.user || adminOnlyField(args),
        update: adminOnlyField,
      },
      admin: {
        description:
          'Superadministrátor = vše. Administrátor = vše kromě nastavení webů a vyhledávání; spravuje uživatele (kromě superadministrátorů, nemaže). Editor = Aktuality, Kalendář, Publikace, Workshopy a média.',
      },
      // Admins never see / submit `superadmin` (UI filter + server validate; UI filter alone is bypassable).
      filterOptions: ({ options, req }) =>
        isSuperadmin(req.user) || !req.user ? options : options.filter((o) => (typeof o === 'string' ? o : o.value) !== 'superadmin'),
      validate: (value: unknown, { req }: { req: { user?: unknown } }) =>
        value === 'superadmin' && req.user && !isSuperadmin(req.user) ? 'Roli Superadministrátor může přidělit jen superadministrátor.' : true,
      saveToJWT: true,
    },
    // Below profile fields, above Payload Settings — personal account action only.
    {
      name: 'adminTourRestart',
      type: 'ui',
      admin: {
        components: {
          Field: '/components/admin/AccountHelpSettings#AccountHelpSettingsField',
        },
        disableListColumn: true,
      },
      label: 'Tutorial',
    },
  ],
  labels: {
    plural: 'Uživatelé',
    singular: 'Uživatel',
  },
}
