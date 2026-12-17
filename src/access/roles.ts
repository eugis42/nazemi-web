import type { Access, AccessArgs, FieldAccess } from 'payload'

/**
 * superadmin — everything.
 * admin      — everything except Administrace (Weby, Uživatelé, Vyhledávání);
 *              may edit Nastavení webu tabs (Navigace/Kontakt/Patička) on a site.
 * editor     — Aktuality, Kalendář, Publikace, Workshopy, Média.
 *              Other collections readable for relation pickers, hidden in nav.
 */
export type UserRole = 'superadmin' | 'admin' | 'editor'

const ROLES: readonly UserRole[] = ['superadmin', 'admin', 'editor']

export const userRole = (user: unknown): UserRole | null => {
  if (!user || typeof user !== 'object') return null
  const role = (user as { role?: unknown }).role
  return ROLES.includes(role as UserRole) ? (role as UserRole) : null
}

export const isSuperadmin = (user: unknown) => userRole(user) === 'superadmin'
/** superadmin or admin */
export const isAdmin = (user: unknown) => {
  const role = userRole(user)
  return role === 'superadmin' || role === 'admin'
}

const reqUser = (args: Pick<AccessArgs, 'req'>) => args.req.user

/** Auth collection `access.admin` — who may open the admin UI (boolean only). */
export const canAccessAdminBoolean = ({ req }: Pick<AccessArgs, 'req'>) => userRole(req.user) !== null

export const authenticated: Access = ({ req }) => userRole(req.user) !== null
export const anyRole: Access = authenticated
export const adminOnly: Access = (args) => isAdmin(reqUser(args))
export const superadminOnly: Access = (args) => isSuperadmin(reqUser(args))
export const superadminOnlyField: FieldAccess = ({ req }) => isSuperadmin(req.user)

/** `admin.hidden` — hide collection from nav/dashboard for editors. */
export const hiddenForEditor = ({ user }: { user: unknown }) => !isAdmin(user)
export const hiddenForNonSuperadmin = ({ user }: { user: unknown }) => !isSuperadmin(user)

/** Editor-managed content (Aktuality, Kalendář, Publikace, Workshopy). */
export const editorCollectionAccess = {
  create: anyRole,
  delete: anyRole,
  read: authenticated,
  update: anyRole,
}

/** Admin-managed content (Stránky, Projekty, Lidé, Přehledy, taxonomies): editors read-only. */
export const adminCollectionAccess = {
  create: adminOnly,
  delete: adminOnly,
  read: authenticated,
  update: adminOnly,
}

/** Weby: everyone reads (site picker). Admin updates (Nastavení webu fields); field access guards the rest. */
export const sitesAccess = {
  create: superadminOnly,
  delete: superadminOnly,
  read: authenticated,
  readVersions: superadminOnly,
  update: adminOnly,
}

/** Nav-only shells (Navigace / Kontakt / Patička). */
export const siteSettingsNavAccess = {
  create: () => false,
  delete: () => false,
  read: adminOnly,
  update: () => false,
}

const superadminOrSelf: Access = ({ req, id }) => {
  if (!req.user) return false
  if (isSuperadmin(req.user)) return true
  // Own record only. No `id` (Access Operation) → hide Users from nav.
  return Boolean(id && String(id) === String(req.user.id))
}

const self = (user: { id: number | string }) => ({ id: { equals: user.id } })

/** Superadmin: all. Admin: editors + own profile (Where → also guards bulk ops). Editor: self. */
const usersUpdate: Access = (args) => {
  const { user } = args.req
  if (isSuperadmin(user)) return true
  if (user && isAdmin(user)) return { or: [{ role: { equals: 'editor' } }, self(user)] }
  return superadminOrSelf(args)
}

/** Admins may delete/unlock editors only; admins are administered by superadmins. */
const superadminOrEditorTarget: Access = ({ req }) => {
  if (isSuperadmin(req.user)) return true
  if (isAdmin(req.user)) return { role: { equals: 'editor' } }
  return false
}

export const usersAccess = {
  admin: canAccessAdminBoolean,
  create: adminOnly,
  delete: superadminOrEditorTarget,
  read: (args: AccessArgs) => isAdmin(args.req.user) || superadminOrSelf(args),
  unlock: superadminOrEditorTarget,
  update: usersUpdate,
}

/** Role field: superadmin always; admin only on editor accounts (value further limited by validate). */
export const roleFieldUpdate: FieldAccess = ({ req, doc }) =>
  isSuperadmin(req.user) || (isAdmin(req.user) && (doc as { role?: string } | undefined)?.role === 'editor')

export const mediaAccess = {
  create: anyRole,
  delete: anyRole,
  read: () => true,
  update: anyRole,
}

export const formsAccess = {
  create: adminOnly,
  delete: adminOnly,
  read: () => true, // public: form embeds on site
  update: adminOnly,
}

export const formSubmissionsAccess = {
  // Public create only via gated `/api/form-submit` (Local API + overrideAccess).
  create: () => false,
  delete: adminOnly,
  read: adminOnly,
  update: () => false,
}

export const searchIndexAccess = {
  create: superadminOnly,
  delete: superadminOnly,
  read: superadminOnly,
  update: superadminOnly,
}
