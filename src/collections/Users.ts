import type { CollectionBeforeChangeHook, CollectionBeforeDeleteHook, CollectionBeforeOperationHook, CollectionConfig, PayloadRequest } from 'payload'
import { APIError, Forbidden } from 'payload'

import { isAdmin, isSuperadmin, roleFieldUpdate, usersAccess } from '@/access/roles'
import { ADMIN_NAV_ADMINISTRATION } from '@/lib/admin-nav-groups'

/** Nobody sets another user's password (own via profile, others via "Zapomenuté heslo"). Initial password on create is OK. */
const blockForeignPasswordChange: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  const { data, id } = args as { data?: { password?: unknown }; id?: number | string }
  if (operation !== 'update' || !req.user || !data?.password) return args
  if (id == null || String(id) !== String(req.user.id)) {
    throw new Forbidden(req.t)
  }
  return args
}

const LAST_SUPERADMIN_MSG =
  'Poslední superadministrátor nemůže přijít o roli. Nejdřív předejte roli: udělejte superadministrátora z jiného (i nového) účtu.'

const assertAnotherSuperadmin = async (req: PayloadRequest, excludeId: number | string) => {
  const { totalDocs } = await req.payload.count({
    collection: 'users',
    overrideAccess: true,
    req,
    where: { and: [{ role: { equals: 'superadmin' } }, { id: { not_equals: excludeId } }] },
  })
  if (totalDocs < 1) throw new APIError(LAST_SUPERADMIN_MSG, 400, null, true)
}

const guardLastSuperadminChange: CollectionBeforeChangeHook = async ({ data, operation, originalDoc, req }) => {
  if (operation === 'update' && originalDoc?.role === 'superadmin' && data.role && data.role !== 'superadmin') {
    await assertAnotherSuperadmin(req, originalDoc.id)
  }
  return data
}

const guardLastSuperadminDelete: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const doc = await req.payload.findByID({ collection: 'users', depth: 0, id, overrideAccess: true, req })
  if (doc?.role === 'superadmin') await assertAnotherSuperadmin(req, id)
}

const authCookiesSecure = (process.env.NEXT_PUBLIC_SERVER_URL || '').startsWith('https://')

export const Users: CollectionConfig = {
  slug: 'users',
  access: usersAccess,
  admin: {
    defaultColumns: ['name', 'email', 'role'],
    group: ADMIN_NAV_ADMINISTRATION,
    useAsTitle: 'email',
    components: {
      edit: {
        beforeDocumentControls: ['/components/admin/HideForeignPasswordChange#HideForeignPasswordChange'],
      },
    },
  },
  hooks: {
    beforeChange: [guardLastSuperadminChange],
    beforeDelete: [guardLastSuperadminDelete],
    beforeOperation: [blockForeignPasswordChange],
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
        create: ({ req }) => !req.user || isAdmin(req.user),
        update: roleFieldUpdate,
      },
      admin: {
        description:
          'Superadministrátor = vše, spravuje administrátory. Administrátor = vše kromě nastavení webů a vyhledávání; spravuje jen editory. Editor = Aktuality, Kalendář, Publikace, Workshopy a média. Předání superadministrace: nejdřív povyšte jiný účet, pak můžete snížit svůj.',
      },
      // Admins assign only `editor` (UI filter + server validate; UI filter alone is bypassable).
      filterOptions: ({ data, options, req }) =>
        isSuperadmin(req.user) || !req.user
          ? options
          : options.filter((o) => {
              const v = typeof o === 'string' ? o : o.value
              return v === 'editor' || v === data?.role
            }),
      validate: (value: unknown, { previousValue, req }: { previousValue?: unknown; req: { user?: unknown } }) => {
        if (!req.user || isSuperadmin(req.user) || value === previousValue) return true
        return isAdmin(req.user) && value === 'editor' ? true : 'Administrátor může přidělit jen roli Editor.'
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
