'use client'

import { useAuth } from '@payloadcms/ui'
import { useEffect } from 'react'

import { isAdmin, isSuperadmin } from '@/access/roles'
import { ADMIN_NAV_ADMINISTRATION, ADMIN_NAV_SITE_SETTINGS } from '@/lib/admin-nav-groups'

type Hide = { administration: boolean; siteSettings: boolean; sites: boolean }

function isHiddenGroupLabel(text: string, hide: Hide): boolean {
  if (text === ADMIN_NAV_ADMINISTRATION) return hide.administration
  if (text === ADMIN_NAV_SITE_SETTINGS || text.startsWith(`${ADMIN_NAV_SITE_SETTINGS} `)) return hide.siteSettings
  return false
}

function toggleHidden(el: HTMLElement, hide: boolean) {
  el.classList.toggle('nazemi-nav-hidden', hide)
}

function apply(hide: Hide) {
  // Weby (sites list) = superadmin only; admins reach site edit via Nastavení webu links.
  for (const a of document.querySelectorAll('a[href="/admin/collections/sites"]')) {
    const item = a.closest('.collections__card-list > li, li') ?? a
    if (item instanceof HTMLElement && !a.closest('.step-nav')) toggleHidden(item, hide.sites)
  }
  const wrap = document.querySelector('.nav__wrap')
  if (wrap) {
    for (const group of wrap.querySelectorAll(':scope > .nav-group')) {
      const label = group.querySelector('.nav-group__label')
      if (!(label instanceof HTMLElement) || !(group instanceof HTMLElement)) continue
      const text = label.textContent?.trim() ?? ''
      toggleHidden(group, isHiddenGroupLabel(text, hide))
    }
  }

  for (const labelEl of document.querySelectorAll('.collections__label')) {
    if (!(labelEl instanceof HTMLElement)) continue
    const text = labelEl.textContent?.trim() ?? ''
    const group = labelEl.closest('.collections__group')
    if (group instanceof HTMLElement) toggleHidden(group, isHiddenGroupLabel(text, hide))
  }
}

/** Administrace + Nastavení webu = admin+; Weby link = superadmin only. */
export function HideAdministrationNav() {
  const { user } = useAuth()
  const administration = Boolean(user) && !isAdmin(user)
  const sites = Boolean(user) && !isSuperadmin(user)
  const siteSettings = Boolean(user) && !isAdmin(user)

  useEffect(() => {
    let raf = 0
    let observer: MutationObserver | undefined

    const hide = { administration, siteSettings, sites }
    const attach = () => {
      cancelAnimationFrame(raf)
      apply(hide)
      const wrap = document.querySelector('.nav__wrap')
      if (!wrap) {
        raf = requestAnimationFrame(attach)
        return
      }
      observer = new MutationObserver(() => {
        apply(hide)
      })
      observer.observe(wrap, { childList: true, subtree: true })
      const shell = document.querySelector('.template-default')
      if (shell) observer.observe(shell, { childList: true, subtree: true })
    }

    attach()

    return () => {
      cancelAnimationFrame(raf)
      observer?.disconnect()
      apply({ administration: false, siteSettings: false, sites: false })
    }
  }, [administration, siteSettings, sites])

  return null
}
