import type { CollectionConfig } from 'payload'

import { usersAccess } from '@/access/roles'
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
        update: ({ req }) => (req.user as { role?: string } | null)?.role === 'admin',
      },
      admin: {
        description:
          'Administrátor = weby, nastavení webu, uživatelé, vyhledávání. Editor = obsah, média, kategorizace. Víc administrátorů je v pořádku.',
      },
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
