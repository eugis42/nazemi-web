'use client'

import { useAuth, useDocumentInfo } from '@payloadcms/ui'

/** "Změnit heslo" only on own profile (server blocks foreign password changes anyway). */
export function HideForeignPasswordChange() {
  const { user } = useAuth()
  const { id } = useDocumentInfo()
  if (id == null || !user || String(id) === String(user.id)) return null
  // First control is always "Změnit heslo"; "Vynutit odemčení" (if permitted) follows and stays.
  return <style>{'.auth-fields__controls > button:first-child{display:none}'}</style>
}
