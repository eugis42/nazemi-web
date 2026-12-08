'use client'

import { useEffect } from 'react'

function stamp(el: Element | null, attr: string) {
  if (!(el instanceof HTMLElement)) return
  if (el.getAttribute('data-tour') === attr) return
  el.setAttribute('data-tour', attr)
}

/**
 * Stamp stable data-tour markers on Payload doc chrome for tours/hints.
 * Renders nothing — runs on edit views via beforeDocumentControls.
 */
export function DocTourAnchors() {
  useEffect(() => {
    const apply = () => {
      stamp(
        document.querySelector('.live-preview-toggler'),
        'doc-live-preview',
      )

      const versions =
        document.querySelector('a[href*="/versions"]') ??
        document.querySelector('.doc-controls a[href*="versions"]')
      stamp(versions, 'doc-versions')

      const controls =
        document.querySelector('.doc-controls__controls') ??
        document.querySelector('.doc-controls')
      stamp(controls, 'doc-save-publish')

      const showOnMain = document.querySelector('#field-showOnMainSite')
      stamp(showOnMain, 'doc-show-on-main')

      const workshop =
        document.querySelector('#field-workshop') ??
        document.querySelector('#field-scheduledWorkshops')
      stamp(workshop, 'doc-workshop-calendar')
    }

    apply()
    const obs = new MutationObserver(() => apply())
    obs.observe(document.body, { childList: true, subtree: true })
    const t = window.setInterval(apply, 1500)
    return () => {
      obs.disconnect()
      window.clearInterval(t)
    }
  }, [])

  return null
}
