'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import type { Site } from '@/payload-types'
import { useOpenForm } from '@/components/frontend/FormModalProvider'
import { CaretDownIcon, CaretRightIcon, SearchIcon } from '@/components/frontend/icons'
import { withSiteQuery } from '@/lib/content'
import type { SiteHrefContext } from '@/lib/site-hosting'
import type { MenuItem } from '@/lib/menu'
import { resolveMenuItem } from '@/lib/menu'
import type { ResolvedNavTarget } from '@/lib/nav-target'

type SecondaryItem = NonNullable<Site['secondaryMenu']>[number]

const MENU_ANIM_MS = 220
const SUBMENU_ANIM_MS = 220
/** Matches the `gap-x-5` between nav items — the wrap math needs it in pixels. */
const NAV_GAP_PX = 20
const NAV_ROW_ATTR = 'data-nav-row'

function isActiveHref(pathname: string, href?: string | null) {
  if (!href || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('#')) {
    return false
  }
  const target = href.split('?')[0].replace(/\/$/, '') || '/'
  if (target === '/') return pathname === '/'
  return pathname === target || pathname.startsWith(`${target}/`)
}

function menuTargetKey(target: ResolvedNavTarget, index: number) {
  return target.kind === 'form'
    ? `form-${target.formId}-${index}`
    : `${target.href}-${index}`
}

function evenRowSizes(itemCount: number, rowCount: number) {
  const base = Math.floor(itemCount / rowCount)
  const extra = itemCount % rowCount
  return Array.from({ length: rowCount }, (_, index) => base + (index < extra ? 1 : 0))
}

function measureItemsRowWidth(items: HTMLElement[], gapPx = NAV_GAP_PX) {
  if (!items.length) return 0
  return items.reduce(
    (sum, item, index) => sum + item.offsetWidth + (index > 0 ? gapPx : 0),
    0,
  )
}

function measureLinkWidth(item: HTMLElement) {
  if (item.matches('[data-component="nav-link"]')) return item.offsetWidth
  const slot = item.querySelector<HTMLElement>('[data-nav-slot]')
  return slot?.offsetWidth ?? item.offsetWidth
}

function getTopLevelMenuItems(main: HTMLElement) {
  const rows = [...main.querySelectorAll<HTMLElement>(`[${NAV_ROW_ATTR}]`)]
  const source = rows.length
    ? rows.flatMap((row) => [...row.children] as HTMLElement[])
    : ([...main.children] as HTMLElement[])

  return source.filter(
    (child) =>
      child.matches('[data-component="nav-link"]') || child.matches('[data-component="nav-item"]'),
  )
}

function balancedBreakAfterIndices(items: HTMLElement[], availableWidth: number) {
  const itemCount = items.length
  if (itemCount < 2) return [] as number[]

  for (let rowCount = 2; rowCount <= itemCount; rowCount += 1) {
    const sizes = evenRowSizes(itemCount, rowCount)
    let offset = 0
    let fits = true

    for (const size of sizes) {
      const rowItems = items.slice(offset, offset + size)
      const widths = rowItems.map((item) => {
        const width = measureLinkWidth(item)
        // Temporarily stash so we can sum without re-querying layout mid-loop.
        return width
      })
      const rowWidth = widths.reduce(
        (sum, width, index) => sum + width + (index > 0 ? NAV_GAP_PX : 0),
        0,
      )
      if (rowWidth > availableWidth + 0.5) {
        fits = false
        break
      }
      offset += size
    }

    if (fits) {
      const indices: number[] = []
      let count = 0
      for (let index = 0; index < sizes.length - 1; index += 1) {
        count += sizes[index]
        indices.push(count - 1)
      }
      return indices
    }
  }

  return [] as number[]
}

function clearMainMenuRows(main: HTMLElement) {
  main.querySelectorAll(`[${NAV_ROW_ATTR}]`).forEach((row) => {
    while (row.firstChild) main.appendChild(row.firstChild)
    row.remove()
  })
}

function applyMainMenuRows(main: HTMLElement, breakAfterIndices: number[]) {
  const items = getTopLevelMenuItems(main)
  const groups: Array<[number, number]> = []
  let start = 0
  for (const breakIndex of breakAfterIndices) {
    groups.push([start, breakIndex + 1])
    start = breakIndex + 1
  }
  groups.push([start, items.length])

  const signature = groups.map(([from, to]) => to - from).join(',')
  const existing = [...main.querySelectorAll(`[${NAV_ROW_ATTR}]`)]
    .map((row) => row.children.length)
    .join(',')
  if (signature === existing) return

  clearMainMenuRows(main)
  const ordered = getTopLevelMenuItems(main)

  for (const [from, to] of groups) {
    const row = document.createElement('div')
    row.setAttribute(NAV_ROW_ATTR, '')
    row.className = 'flex flex-row flex-wrap items-center justify-end gap-x-5'
    ordered.slice(from, to).forEach((item) => row.appendChild(item))
    main.appendChild(row)
  }
}

function measureRowWidth(container: HTMLElement) {
  const links = getTopLevelMenuItems(container).map((item) => {
    if (item.matches('[data-component="nav-link"]')) return item
    return item.querySelector<HTMLElement>('[data-nav-slot]') ?? item
  })
  return measureItemsRowWidth(links)
}

function navLinkAttrs(active: boolean) {
  return active
    ? ({ 'aria-current': 'page' as const, 'data-active': 'true' as const })
    : {}
}

function SearchButton({ siteHref }: { siteHref: SiteHrefContext }) {
  return (
    <a
      aria-label="Vyhledávání"
      className="btn-search"
      data-component="search-button"
      href={withSiteQuery('/hledat', siteHref)}
    >
      <SearchIcon />
    </a>
  )
}

export function SiteHeader({
  logoAlt,
  logoNavbarPadding,
  logoUrl,
  mainMenu,
  secondaryMenu,
  siteName,
  siteHref,
}: {
  logoAlt?: string
  logoNavbarPadding?: number | null
  logoUrl?: string | null
  mainMenu?: MenuItem[] | null
  secondaryMenu?: SecondaryItem[] | null
  siteName: string
  siteHref: SiteHrefContext
}) {
  const headerRef = useRef<HTMLElement>(null)
  const mainMenuRef = useRef<HTMLDivElement>(null)
  const [navState, setNavState] = useState<'closed' | 'opening' | 'open' | 'closing'>('closed')
  const [expanded, setExpanded] = useState(false)
  const [openSubmenu, setOpenSubmenu] = useState<number | null>(null)
  const [closingSubmenu, setClosingSubmenu] = useState<number | null>(null)
  const pathname = usePathname()
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const isOpen = navState !== 'closed'
  const items = useMemo(() => mainMenu || [], [mainMenu])

  const syncOffset = useCallback(() => {
    const header = headerRef.current
    if (!header) return

    const mobile = window.matchMedia('(max-width: 1023px)').matches
    const menubar = header.querySelector<HTMLElement>('[data-component="mobile-menubar"]')

    // Mobile: always menubar height — menu open/close must never move page content.
    let offset = header.offsetHeight
    if (mobile && menubar) {
      offset = menubar.offsetHeight
      const headerRect = header.getBoundingClientRect()
      const menubarRect = menubar.getBoundingClientRect()
      header.style.setProperty('--mobile-menubar-bottom', `${menubarRect.bottom - headerRect.top}px`)
    } else {
      header.style.removeProperty('--mobile-menubar-bottom')
    }

    document.documentElement.style.setProperty('--site-header-offset', `${offset}px`)
  }, [])


  useEffect(() => {
    syncOffset()
    window.addEventListener('resize', syncOffset)

    let observer: ResizeObserver | undefined
    if (headerRef.current && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(syncOffset)
      observer.observe(headerRef.current)
    }

    return () => {
      window.removeEventListener('resize', syncOffset)
      observer?.disconnect()
    }
  }, [syncOffset])

  // Desktop nav wrap — port of design `js/nav.js` `syncNavWrap` (DOM rows after React commit).
  useLayoutEffect(() => {
    const main = mainMenuRef.current
    const nav = document.getElementById('site-nav')
    if (!main || !nav) return undefined

    const syncNavWrap = () => {
      clearMainMenuRows(main)

      if (!window.matchMedia('(min-width: 1024px)').matches) {
        nav.removeAttribute('data-nav-wrapped')
        return
      }

      const secondary = nav.querySelector<HTMLElement>('[data-component="secondary-menu"]')
      const separator = nav.querySelector<HTMLElement>('[data-component="nav-menu-separator"]')
      const separatorWidth = separator?.offsetWidth ?? 0
      const secondaryRowWidth = secondary ? measureRowWidth(secondary) : 0
      const mainRowWidth = measureRowWidth(main)
      const navWidth = nav.clientWidth
      const gaps = NAV_GAP_PX * 2
      const mainAvailableWidth = navWidth - separatorWidth - secondaryRowWidth - gaps
      const wrapped = mainRowWidth > mainAvailableWidth + 0.5

      nav.toggleAttribute('data-nav-wrapped', wrapped)
      if (wrapped) {
        applyMainMenuRows(main, balancedBreakAfterIndices(getTopLevelMenuItems(main), mainAvailableWidth))
      }
      syncOffset()
    }

    syncNavWrap()
    window.addEventListener('resize', syncNavWrap)
    void document.fonts?.ready.then(syncNavWrap)

    return () => {
      window.removeEventListener('resize', syncNavWrap)
      clearMainMenuRows(main)
      nav.removeAttribute('data-nav-wrapped')
    }
  }, [items, pathname, syncOffset])

  useEffect(() => {
    if (navState === 'opening') {
      const frame = requestAnimationFrame(() => {
        requestAnimationFrame(() => setExpanded(true))
      })
      const timer = setTimeout(() => setNavState('open'), MENU_ANIM_MS)
      return () => {
        cancelAnimationFrame(frame)
        clearTimeout(timer)
      }
    }

    if (navState === 'closing') {
      const timer = setTimeout(() => setNavState('closed'), MENU_ANIM_MS)
      return () => clearTimeout(timer)
    }

    return undefined
  }, [navState])

  // Keep --site-header-offset in sync with open/closed mobile menu (attrs drive the measure).
  useEffect(() => {
    syncOffset()
  }, [navState, syncOffset])

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)')
    const onChange = (event: MediaQueryListEvent) => {
      if (!event.matches) return
      setOpenSubmenu(null)
      setClosingSubmenu(null)
      setExpanded(false)
      setNavState('closed')
    }
    desktop.addEventListener('change', onChange)
    return () => desktop.removeEventListener('change', onChange)
  }, [])

  const startClose = useCallback(() => {
    setOpenSubmenu(null)
    setClosingSubmenu(null)
    setExpanded(false)
    setNavState('closing')
  }, [])

  const closeSubmenu = useCallback(() => {
    if (openSubmenu === null) return
    const index = openSubmenu
    setOpenSubmenu(null)
    setClosingSubmenu(index)
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    closeTimerRef.current = setTimeout(() => {
      setClosingSubmenu(null)
      closeTimerRef.current = null
    }, SUBMENU_ANIM_MS)
  }, [openSubmenu])

  useEffect(() => {
    if (!isOpen) return undefined
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (openSubmenu !== null || closingSubmenu !== null) {
        closeSubmenu()
        return
      }
      startClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [isOpen, openSubmenu, closingSubmenu, closeSubmenu, startClose])

  useEffect(
    () => () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    },
    [],
  )

  const closeNav = () => {
    setOpenSubmenu(null)
    setClosingSubmenu(null)
    setNavState('closed')
    setExpanded(false)
  }

  const headerAttrs = {
    ...(navState === 'open' || navState === 'opening' || navState === 'closing'
      ? { 'data-nav-open': '' }
      : {}),
    ...(navState === 'opening' ? { 'data-nav-opening': '' } : {}),
    ...(navState === 'closing' ? { 'data-nav-closing': '' } : {}),
  }

  const renderMainItems = (list: MenuItem[], indexOffset = 0) =>
    list.map((item, localIndex) => {
      const index = indexOffset + localIndex
      const resolved = resolveMenuItem(item)
      if (!resolved) return null
      const childActive = Boolean(
        item.children?.some((child) => {
          const childResolved = resolveMenuItem(child)
          return (
            childResolved?.kind === 'link' && isActiveHref(pathname, childResolved.href)
          )
        }),
      )
      const active =
        (resolved.kind === 'link' && isActiveHref(pathname, resolved.href)) || childActive

      return (
        <NavItem
          closing={closingSubmenu === index}
          index={index}
          isActive={active}
          isSubmenuOpen={openSubmenu === index}
          item={item}
          key={menuTargetKey(resolved, index)}
          onCloseNav={closeNav}
          onCloseSubmenu={closeSubmenu}
          onOpenSubmenu={() => {
            setClosingSubmenu(null)
            setOpenSubmenu(index)
          }}
          siteHref={siteHref}
        />
      )
    })


  return (
    <header
      className="border-ground fixed inset-x-0 top-0 z-50 border-0 border-b-ground bg-sky max-lg:border-b-0 max-lg:pt-0 max-lg:pb-0 lg:border-b-2 lg:overflow-visible lg:py-0"
      data-component="site-header"
      ref={headerRef}
      {...headerAttrs}
    >
      <div className="container">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-x-0 pl-2.5 pr-[15px] max-lg:gap-y-0 lg:items-stretch lg:border-x-2 lg:border-x-ground">
          <div
            className="max-lg:relative max-lg:z-30 max-lg:flex max-lg:w-full max-lg:items-center max-lg:gap-x-5 max-lg:bg-sky max-lg:pt-3 max-lg:pb-3 lg:contents"
            data-component="mobile-menubar"
          >
            <div className="flex shrink-0 items-center gap-2.5 lg:self-stretch">
              <Link
                aria-label={`${siteName} — domů`}
                className="inline-block shrink-0"
                data-component="logo"
                href={withSiteQuery('/', siteHref)}
                onClick={closeNav}
              >
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    alt={logoAlt || siteName}
                    className="h-[45px] w-auto box-border lg:h-[57px]"
                    height={57}
                    src={logoUrl}
                    style={
                      logoNavbarPadding && logoNavbarPadding > 0
                        ? { padding: `${logoNavbarPadding}px` }
                        : undefined
                    }
                    width={116}
                  />
                ) : (
                  <span className="font-saans text-xl text-ground">{siteName}</span>
                )}
              </Link>
              <div
                aria-hidden="true"
                className="hidden h-[76px] w-[2px] shrink-0 bg-ground lg:block"
                data-component="menubar-separator"
              />
            </div>

            <div className="ms-auto flex shrink-0 items-center gap-2.5 lg:hidden">
              <SearchButton siteHref={siteHref} />
              <button
                aria-controls="site-nav"
                aria-expanded={isOpen}
                aria-label="Menu"
                className="btn-nav-toggle"
                data-nav-toggle
                onClick={() => {
                  if (navState === 'opening' || navState === 'closing') return
                  if (isOpen) {
                    startClose()
                    return
                  }
                  setNavState('opening')
                }}
                type="button"
              >
                <span aria-hidden="true" className="btn-nav-toggle-icon" />
              </button>
            </div>
          </div>

            <div
              className={`mobile-nav-shell max-lg:w-full lg:contents ${isOpen ? 'is-active' : ''} ${expanded ? 'is-expanded' : ''}`}
              data-component="mobile-nav-shell"
            >
            <div className="mobile-nav-shell-inner max-lg:min-h-0 max-lg:overflow-hidden lg:contents">
              <nav
                aria-label="Hlavní navigace"
                className="flex w-full flex-col gap-4 max-lg:py-4 lg:min-w-0 lg:flex-1 lg:flex-row lg:flex-nowrap lg:items-stretch lg:justify-end lg:gap-x-5 lg:overflow-visible lg:py-0"
                data-nav-panel
                id="site-nav"
              >
                <div
                  className="flex w-full flex-col gap-4 lg:w-auto lg:min-w-0 lg:flex-1 lg:flex-row lg:flex-wrap lg:items-center lg:justify-end lg:gap-x-5 lg:gap-y-1"
                  data-component="main-menu"
                  ref={mainMenuRef}
                >
                  {renderMainItems(items)}
                </div>
                {secondaryMenu && secondaryMenu.length > 0 && (
                  <div
                    aria-hidden="true"
                    className="w-[2px] shrink-0 self-stretch bg-ground max-lg:hidden"
                    data-component="nav-menu-separator"
                  />
                )}
                <div
                  className="flex w-full gap-4 max-lg:flex-col lg:w-auto lg:shrink-0 lg:gap-x-5 lg:gap-y-1"
                  data-component="secondary-menu"
                >
                  {secondaryMenu?.map((item, index) => {
                    const resolved = resolveMenuItem(item)
                    if (!resolved) return null
                    return (
                      <MenuTargetLink
                        key={menuTargetKey(resolved, index)}
                        onNavigate={closeNav}
                        siteHref={siteHref}
                        target={resolved}
                      />
                    )
                  })}
                </div>
              </nav>
            </div>
          </div>

          <div className="hidden shrink-0 lg:flex lg:items-center" data-component="header-search">
            <SearchButton siteHref={siteHref} />
          </div>
        </div>
      </div>
    </header>
  )
}

function MenuTargetLink({
  className = '',
  onNavigate,
  siteHref,
  target,
  ...activeAttrs
}: {
  className?: string
  onNavigate?: () => void
  siteHref: SiteHrefContext
  target: ResolvedNavTarget | null
} & Record<string, unknown>) {
  const openForm = useOpenForm()
  const pathname = usePathname()
  if (!target) return null

  if (target.kind === 'form') {
    return (
      <button
        className={className}
        data-component="nav-link"
        data-variant="form"
        onClick={() => {
          openForm({ formId: target.formId, title: target.formTitle || target.label })
          onNavigate?.()
        }}
        type="button"
        {...navLinkAttrs(false)}
      >
        {target.label}
      </button>
    )
  }

  const { external, href, label } = target
  const active = !external && isActiveHref(pathname, href)
  const attrs = Object.keys(activeAttrs).length ? activeAttrs : navLinkAttrs(active)

  if (external) {
    return (
      <a
        className={className}
        data-component="nav-link"
        data-variant="external"
        href={href}
        onClick={onNavigate}
        rel="noopener noreferrer"
        target="_blank"
        {...attrs}
      >
        {`↗ ${label}`}
      </a>
    )
  }

  return (
    <Link
      className={className}
      data-component="nav-link"
      href={withSiteQuery(href, siteHref)}
      onClick={onNavigate}
      {...attrs}
    >
      {label}
    </Link>
  )
}

function NavItem({
  closing,
  isActive,
  isSubmenuOpen,
  item,
  onCloseNav,
  onCloseSubmenu,
  onOpenSubmenu,
  siteHref,
}: {
  closing: boolean
  index: number
  isActive: boolean
  isSubmenuOpen: boolean
  item: MenuItem
  onCloseNav: () => void
  onCloseSubmenu: () => void
  onOpenSubmenu: () => void
  siteHref: SiteHrefContext
}) {
  const pathname = usePathname()
  const openForm = useOpenForm()
  const resolved = resolveMenuItem(item)
  if (!resolved) return null
  const activeAttrs = navLinkAttrs(isActive)
  const childItems = (item.children || [])
    .map((child, childIndex) => {
      const childResolved = resolveMenuItem(child)
      if (!childResolved) return null
      return {
        key: menuTargetKey(childResolved, childIndex),
        target: childResolved,
      }
    })
    .filter(Boolean) as { key: string; target: ResolvedNavTarget }[]

  const renderChildLinks = (className: string) =>
    childItems.map((child) => (
      <MenuTargetLink
        className={className}
        key={child.key}
        onNavigate={onCloseNav}
        siteHref={siteHref}
        target={child.target}
        {...(child.target.kind === 'link'
          ? navLinkAttrs(isActiveHref(pathname, child.target.href))
          : navLinkAttrs(false))}
        {...(child.target.kind === 'link' ? { 'data-nav-level': '2' } : { 'data-nav-level': '2' })}
      />
    ))

  if (!childItems.length) {
    return (
      <MenuTargetLink
        onNavigate={onCloseNav}
        siteHref={siteHref}
        target={resolved}
        {...activeAttrs}
      />
    )
  }

  // Parent with children must be a real href (forms can't own a submenu).
  const parentHref =
    resolved.kind === 'link' ? withSiteQuery(resolved.href, siteHref) : '#'
  const panelOpen = isSubmenuOpen || closing

  return (
    <div
      className="nav-item w-full lg:relative lg:inline-flex lg:w-auto lg:self-center"
      data-component="nav-item"
      {...(isSubmenuOpen ? { 'data-nav-submenu-open': '' } : {})}
    >
      <a
        className="nav-item-trigger"
        data-component="nav-link"
        data-has-submenu="true"
        data-nav-level="1"
        data-nav-slot
        href={parentHref}
        onClick={(event) => {
          if (resolved.kind === 'form') {
            event.preventDefault()
            openForm({ formId: resolved.formId, title: resolved.formTitle || resolved.label })
            onCloseNav()
            return
          }
          if (!window.matchMedia('(max-width: 1023px)').matches) return
          event.preventDefault()
          onOpenSubmenu()
        }}
        {...activeAttrs}
      >
        <span>{resolved.label}</span>
        <span aria-hidden="true" className="nav-item-carets shrink-0">
          <CaretDownIcon />
          <CaretRightIcon />
        </span>
      </a>

      <div className="nav-item-panel max-lg:hidden" data-component="nav-item-panel">
        <div data-component="nav-submenu">{renderChildLinks('nav-submenu-link')}</div>
      </div>

      {panelOpen ? (
        <div
          aria-hidden={!isSubmenuOpen}
          className={`nav-mobile-panel lg:hidden${closing ? ' nav-mobile-panel--closing' : ''}`}
          data-component="nav-mobile-panel"
        >
          <div className="nav-mobile-panel-inner">
            <button className="nav-mobile-back" data-nav-back onClick={onCloseSubmenu} type="button">
              ← Zpět
            </button>
            <div className="nav-mobile-level">
              <Link
                className="nav-mobile-parent"
                data-component="nav-link"
                data-nav-level="1"
                href={parentHref}
                onClick={onCloseNav}
                {...activeAttrs}
              >
                {resolved.label}
              </Link>
              <div className="nav-mobile-submenu" data-component="nav-submenu">
                {renderChildLinks('nav-submenu-link')}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
