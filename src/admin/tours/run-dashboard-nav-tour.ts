import { startHelpTour } from '@/admin/help/run-tour'
import { TOUR_IDS } from '@/admin/help/storage'
import { waitForSelector } from '@/admin/help/wait-for'
import { buildDashboardNavSteps } from '@/admin/tours/dashboard-nav'

/** Open Payload sidebar if collapsed (root provider sits outside NavProvider). */
export function ensureNavOpen() {
  const nav = document.querySelector('.nav')
  if (!(nav instanceof HTMLElement)) return
  if (nav.classList.contains('nav--nav-open')) return
  const toggler = document.querySelector('#nav-toggler, .nav-toggler')
  if (toggler instanceof HTMLElement) toggler.click()
}

export function waitForNavReady(signal?: AbortSignal, timeoutMs = 8000): Promise<boolean> {
  return new Promise((resolve) => {
    const started = Date.now()
    const tick = () => {
      if (signal?.aborted) {
        resolve(false)
        return
      }
      const nav = document.querySelector('.nav__wrap')
      const site = document.querySelector('[data-tour="admin-site-switcher"]')
      if (nav && site) {
        resolve(true)
        return
      }
      if (Date.now() - started > timeoutMs) {
        resolve(Boolean(nav))
        return
      }
      window.setTimeout(tick, 80)
    }
    tick()
  })
}

/** Start Driver.js dashboard sidebar tour (Czech). Marks done on close/finish. */
export function startDashboardNavTour(onEnd?: () => void): boolean {
  ensureNavOpen()
  return startHelpTour({
    id: TOUR_IDS.dashboardNav,
    steps: buildDashboardNavSteps(),
    onEnd,
  })
}

export async function waitForDocumentEditReady(signal?: AbortSignal): Promise<boolean> {
  const el = await waitForSelector('.document-fields, .doc-controls', { signal })
  return Boolean(el)
}

export async function waitForFormsEditReady(signal?: AbortSignal): Promise<boolean> {
  const el = await waitForSelector('#field-emails, #field-fields, .document-fields', { signal })
  return Boolean(el)
}

export async function waitForSitesEditReady(signal?: AbortSignal): Promise<boolean> {
  const el = await waitForSelector('.tabs-field, .document-fields', { signal })
  return Boolean(el)
}

export async function waitForListReady(signal?: AbortSignal): Promise<boolean> {
  const el = await waitForSelector('.list-controls, .collection-list, .table', { signal })
  return Boolean(el)
}

/** Fixed Lexical toolbar with at least one known control. */
export async function waitForLexicalReady(signal?: AbortSignal): Promise<boolean> {
  const el = await waitForSelector(
    [
      '.fixed-toolbar:not(.fixed-toolbar--hide) .toolbar-popup__dropdown-add',
      '.fixed-toolbar:not(.fixed-toolbar--hide) .toolbar-popup__dropdown-text',
      '.fixed-toolbar:not(.fixed-toolbar--hide) .toolbar-popup__dropdown-blocks',
    ].join(', '),
    { signal, timeoutMs: 5000 },
  )
  return Boolean(el)
}
