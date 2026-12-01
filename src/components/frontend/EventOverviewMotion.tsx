'use client'

import { useLayoutEffect, type ReactNode } from 'react'

/**
 * Sticky bar + size cover to text-column height on lg+ as a 1:1 square.
 * Side = min(text column height, 50% row) — image shrinks to text, keeps 1:1.
 */
export function EventOverviewMotion({ children }: { children: ReactNode }) {
  useLayoutEffect(() => {
    const root = document.querySelector<HTMLElement>('[data-component="event-overview"]')
    if (!root) return undefined

    const sticky = root.querySelector<HTMLElement>('[data-event-overview-sticky]')
    const hero = root.querySelector<HTMLElement>('[data-event-overview-hero]')
    if (!sticky || !hero) return undefined

    const media = hero.querySelector<HTMLElement>('.event-overview-media')
    const body = media?.nextElementSibling as HTMLElement | null
    const img = media?.querySelector('img')
    const header = document.querySelector<HTMLElement>('[data-component="site-header"]')
    const rowQuery = window.matchMedia('(min-width: 1024px)')
    let observer: ResizeObserver | undefined
    let lastKey = ''

    function headerOffset() {
      const fromVar = Number.parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue('--site-header-offset'),
      )
      if (Number.isFinite(fromVar) && fromVar > 0) return fromVar
      return header ? header.offsetHeight : 89
    }

    function clearMediaSize() {
      if (!media) return
      media.style.width = ''
      media.style.height = ''
      lastKey = ''
    }

    function applyMediaSize(bodyHeight: number) {
      if (!media || bodyHeight <= 0) return
      const row = media.parentElement
      const maxW = row ? Math.floor(row.getBoundingClientRect().width * 0.5) : Number.POSITIVE_INFINITY
      // 1:1: when text column taller than half-row, shrink both axes together.
      const side = Math.min(Math.round(bodyHeight), maxW)
      const key = `${side}x${side}`
      if (key === lastKey) return
      media.style.width = `${side}px`
      media.style.height = `${side}px`
      lastKey = key
    }

    function syncMediaSize() {
      if (!media || !body) return
      if (!rowQuery.matches) {
        clearMediaSize()
        observer?.disconnect()
        return
      }
      applyMediaSize(Math.round(body.getBoundingClientRect().height))
      if (observer) observer.observe(body)
    }

    function syncSticky() {
      if (!sticky || !hero) return
      const offset = headerOffset()
      document.documentElement.style.setProperty('--event-sticky-top', `${offset}px`)
      sticky.style.top = `${offset}px`
      const visible = hero.getBoundingClientRect().bottom <= offset
      sticky.classList.toggle('is-visible', visible)
      sticky.setAttribute('aria-hidden', visible ? 'false' : 'true')
    }

    function refresh() {
      syncMediaSize()
      syncSticky()
    }

    if (body && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        if (!rowQuery.matches) return
        syncMediaSize()
      })
    }

    const onImgLoad = () => refresh()
    img?.addEventListener('load', onImgLoad)

    refresh()
    window.addEventListener('scroll', syncSticky, { passive: true })
    window.addEventListener('resize', refresh, { passive: true })
    rowQuery.addEventListener('change', refresh)
    void Promise.resolve(document.fonts?.ready).then(refresh)

    return () => {
      window.removeEventListener('scroll', syncSticky)
      window.removeEventListener('resize', refresh)
      rowQuery.removeEventListener('change', refresh)
      img?.removeEventListener('load', onImgLoad)
      observer?.disconnect()
      clearMediaSize()
    }
  }, [])

  return <>{children}</>
}
