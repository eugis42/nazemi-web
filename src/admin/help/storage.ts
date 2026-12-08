/** Account-scoped admin tours + tips via payload-preferences (not browser-only). */

export const HELP_PREF_KEY = 'nazemi-admin-help'

/** @deprecated localStorage key — migrated once into account prefs. */
export const HELP_DISABLED_KEY = 'nazemi-admin-help:disabled'
const DONE_PREFIX = 'nazemi-admin-help:done:'
const PROMPT_PREFIX = 'nazemi-admin-help:prompt:'
const FORCE_PREFIX = 'nazemi-admin-help:force:'

/** Legacy dashboard-only keys (migrate on read). */
const LEGACY_DASHBOARD_ID = 'dashboard-nav'
const LEGACY_DONE = `nazemi-admin-tour:${LEGACY_DASHBOARD_ID}`
const LEGACY_PROMPT = `nazemi-admin-tour:${LEGACY_DASHBOARD_ID}:prompt`
const LEGACY_FORCE = `nazemi-admin-tour:${LEGACY_DASHBOARD_ID}:force`

/** Phone / narrow admin — tours + tips off entirely. */
export const HELP_MOBILE_MQ = '(max-width: 768px)'

export const TOUR_IDS = {
  dashboardNav: 'dashboard-nav',
  documentEditPanes: 'document-edit-panes',
  formsEdit: 'forms-edit',
  sitesEdit: 'sites-edit',
  mediaList: 'media-list',
  taxonomyList: 'taxonomy-list',
  lexicalEditor: 'lexical-editor',
  blocksPicker: 'blocks-picker',
} as const

export const HINT_IDS = {
  listViewCustomize: 'list-view-customize',
  docLivePreview: 'doc-live-preview',
  docVersions: 'doc-versions',
  docSavePublish: 'doc-save-publish',
  docTabs: 'doc-tabs',
  docShowOnMain: 'doc-show-on-main',
  docWorkshopCalendar: 'doc-workshop-calendar',
  formsEmails: 'forms-emails',
  workshopMainOrder: 'workshop-main-order',
  lideListOrder: 'lide-list-order',
  siteSettingsRedirects: 'site-settings-redirects',
  homepageField: 'homepage-field',
  projektyMainOnly: 'projekty-main-only',
  additionalColors: 'additional-colors',
  speakersFromPerson: 'speakers-from-person',
  externalLinkOg: 'external-link-og',
  formEmailTokens: 'form-email-tokens',
} as const

export type HelpId = (typeof TOUR_IDS)[keyof typeof TOUR_IDS] | (typeof HINT_IDS)[keyof typeof HINT_IDS]

const ALL_HELP_IDS: HelpId[] = [
  ...Object.values(TOUR_IDS),
  ...Object.values(HINT_IDS),
]

export type AdminHelpPrefs = {
  disabled: boolean
  done: string[]
  declined: string[]
}

const DEFAULT_PREFS: AdminHelpPrefs = {
  disabled: false,
  done: [],
  declined: [],
}

type PersistFn = (prefs: AdminHelpPrefs) => void

let cache: AdminHelpPrefs = { ...DEFAULT_PREFS, done: [], declined: [] }
let persistFn: PersistFn | null = null
let hydrated = false
let persistTimer: ReturnType<typeof setTimeout> | null = null
const listeners = new Set<() => void>()

function notify() {
  for (const fn of listeners) fn()
}

export function subscribeHelpPrefs(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function isHelpHydrated(): boolean {
  return hydrated
}

export function getHelpPrefs(): AdminHelpPrefs {
  return {
    disabled: cache.disabled,
    done: [...cache.done],
    declined: [...cache.declined],
  }
}

function schedulePersist() {
  if (!persistFn) return
  if (persistTimer) clearTimeout(persistTimer)
  persistTimer = setTimeout(() => {
    persistTimer = null
    persistFn?.(getHelpPrefs())
  }, 150)
}

function writeCache(next: AdminHelpPrefs, persist = true) {
  cache = {
    disabled: Boolean(next.disabled),
    done: [...new Set(next.done.filter(Boolean))],
    declined: [...new Set(next.declined.filter(Boolean))],
  }
  notify()
  if (persist) schedulePersist()
}

export function isAdminHelpMobile(): boolean {
  if (typeof window === 'undefined') return true
  try {
    return window.matchMedia(HELP_MOBILE_MQ).matches
  } catch {
    return true
  }
}

function readLocalStorageMigration(): AdminHelpPrefs | null {
  if (typeof window === 'undefined') return null
  try {
    // Legacy dashboard keys → unified prefixes first.
    if (localStorage.getItem(LEGACY_DONE) === '1') {
      localStorage.setItem(`${DONE_PREFIX}${LEGACY_DASHBOARD_ID}`, '1')
      localStorage.removeItem(LEGACY_DONE)
    }
    if (localStorage.getItem(LEGACY_PROMPT) === 'declined') {
      localStorage.setItem(`${PROMPT_PREFIX}${LEGACY_DASHBOARD_ID}`, 'declined')
      localStorage.removeItem(LEGACY_PROMPT)
    }
    if (sessionStorage.getItem(LEGACY_FORCE) === '1') {
      sessionStorage.setItem(`${FORCE_PREFIX}${LEGACY_DASHBOARD_ID}`, '1')
      sessionStorage.removeItem(LEGACY_FORCE)
    }

    const done: string[] = []
    const declined: string[] = []
    let found = false

    for (const id of ALL_HELP_IDS) {
      if (localStorage.getItem(`${DONE_PREFIX}${id}`) === '1') {
        done.push(id)
        found = true
      }
      if (localStorage.getItem(`${PROMPT_PREFIX}${id}`) === 'declined') {
        declined.push(id)
        found = true
      }
    }

    const disabled = localStorage.getItem(HELP_DISABLED_KEY) === '1'
    if (disabled) found = true

    if (!found) return null
    return { disabled, done, declined }
  } catch {
    return null
  }
}

function clearLocalStorageHelpKeys() {
  if (typeof window === 'undefined') return
  try {
    localStorage.removeItem(HELP_DISABLED_KEY)
    localStorage.removeItem(LEGACY_DONE)
    localStorage.removeItem(LEGACY_PROMPT)
    for (const id of ALL_HELP_IDS) {
      localStorage.removeItem(`${DONE_PREFIX}${id}`)
      localStorage.removeItem(`${PROMPT_PREFIX}${id}`)
    }
  } catch {
    // ignore
  }
}

function normalizePrefs(raw: unknown): AdminHelpPrefs {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PREFS, done: [], declined: [] }
  const obj = raw as Record<string, unknown>
  const done = Array.isArray(obj.done) ? obj.done.filter((x): x is string => typeof x === 'string') : []
  const declined = Array.isArray(obj.declined)
    ? obj.declined.filter((x): x is string => typeof x === 'string')
    : []
  return {
    disabled: Boolean(obj.disabled),
    done,
    declined,
  }
}

/**
 * Load account prefs (payload-preferences). One-shot migrate from localStorage if account empty.
 */
export function hydrateHelpPrefs(
  raw: unknown,
  persist: PersistFn,
): { prefs: AdminHelpPrefs; migratedFromBrowser: boolean } {
  persistFn = persist
  let prefs = normalizePrefs(raw)
  let migratedFromBrowser = false

  const empty = !prefs.disabled && prefs.done.length === 0 && prefs.declined.length === 0
  if (empty) {
    const legacy = readLocalStorageMigration()
    if (legacy) {
      prefs = legacy
      migratedFromBrowser = true
    }
  }

  clearLocalStorageHelpKeys()
  hydrated = true
  writeCache(prefs, migratedFromBrowser)
  return { prefs, migratedFromBrowser }
}

export function resetHelpHydration() {
  hydrated = false
  persistFn = null
  cache = { ...DEFAULT_PREFS, done: [], declined: [] }
  notify()
}

/** User toggle — ignores mobile (mobile always blocks via isHelpDisabled). */
export function isHelpDisabledByUser(): boolean {
  return cache.disabled
}

/** Effective: mobile OR user disabled OR not hydrated yet (safe default = off). */
export function isHelpDisabled(): boolean {
  if (!hydrated) return true
  if (isAdminHelpMobile()) return true
  return cache.disabled
}

export function setHelpDisabled(disabled: boolean) {
  writeCache({ ...cache, disabled: Boolean(disabled) })
}

export function isDone(id: HelpId): boolean {
  return cache.done.includes(id)
}

export function markDone(id: HelpId) {
  if (cache.done.includes(id)) return
  writeCache({ ...cache, done: [...cache.done, id] })
}

export function clearDone(id: HelpId) {
  writeCache({
    ...cache,
    done: cache.done.filter((x) => x !== id),
    declined: cache.declined.filter((x) => x !== id),
  })
}

export function clearAllDone() {
  writeCache({ ...cache, done: [], declined: [], disabled: false })
}

/** Tour declined at opt-in prompt — don't auto-prompt that tour again. */
export function isPromptDeclined(id: HelpId): boolean {
  return cache.declined.includes(id)
}

export function markPromptDeclined(id: HelpId) {
  if (cache.declined.includes(id)) return
  writeCache({ ...cache, declined: [...cache.declined, id] })
}

/** One-shot force for current tab session only (still browser session). */
export function consumeForce(id: HelpId): boolean {
  try {
    const key = `${FORCE_PREFIX}${id}`
    if (sessionStorage.getItem(key) !== '1') return false
    sessionStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}

export function requestForce(id: HelpId) {
  clearDone(id)
  setHelpDisabled(false)
  try {
    sessionStorage.setItem(`${FORCE_PREFIX}${id}`, '1')
  } catch {
    // ignore
  }
}

/* ---- backwards-compat aliases for dashboard tour ---- */

export const DASHBOARD_NAV_TOUR_ID = TOUR_IDS.dashboardNav
export const DASHBOARD_NAV_TOUR_DONE_KEY = `${DONE_PREFIX}${TOUR_IDS.dashboardNav}`
export const DASHBOARD_NAV_TOUR_PROMPT_KEY = `${PROMPT_PREFIX}${TOUR_IDS.dashboardNav}`
export const DASHBOARD_NAV_TOUR_FORCE_KEY = `${FORCE_PREFIX}${TOUR_IDS.dashboardNav}`

export function isTourDone() {
  return isDone(TOUR_IDS.dashboardNav)
}
export function markTourDone() {
  markDone(TOUR_IDS.dashboardNav)
}
export function clearTourDone() {
  clearDone(TOUR_IDS.dashboardNav)
}
export function isDashboardPromptDeclined() {
  return isPromptDeclined(TOUR_IDS.dashboardNav)
}
export function markDashboardPromptDeclined() {
  markPromptDeclined(TOUR_IDS.dashboardNav)
}
export function clearPromptDeclined() {
  clearDone(TOUR_IDS.dashboardNav)
}
export function consumeForceTour() {
  return consumeForce(TOUR_IDS.dashboardNav)
}
export function requestForceTour() {
  requestForce(TOUR_IDS.dashboardNav)
}
