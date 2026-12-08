'use client'

import { useAuth, usePreferences } from '@payloadcms/ui'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

import 'driver.js/dist/driver.css'

import { FEATURE_HINTS, TOUR_PROMPTS, tabsHintBody } from '@/admin/help/registry'
import {
  collectionSlugFromPath,
  isAdminDashboardPath,
  isCollectionListPath,
  isContentDocumentPath,
  isFormsDocumentPath,
  isMediaListPath,
  isSiteSettingsCollectionPath,
  isSitesDocumentPath,
  isTaxonomyListPath,
  pageMayHaveLexicalToolbar,
} from '@/admin/help/routes'
import { startHelpTour } from '@/admin/help/run-tour'
import {
  HELP_MOBILE_MQ,
  HELP_PREF_KEY,
  HINT_IDS,
  TOUR_IDS,
  consumeForce,
  hydrateHelpPrefs,
  isDone,
  isHelpDisabled,
  isHelpHydrated,
  isPromptDeclined,
  markDone,
  markPromptDeclined,
  resetHelpHydration,
  type HelpId,
} from '@/admin/help/storage'
import { resolveHintAnchor } from '@/admin/help/resolve-anchor'
import { waitForAnySelector } from '@/admin/help/wait-for'
import { MAIN_SITE_SLUG, ADMIN_SITE_COOKIE } from '@/lib/site-context'
import {
  startDashboardNavTour,
  waitForDocumentEditReady,
  waitForFormsEditReady,
  waitForLexicalReady,
  waitForListReady,
  waitForNavReady,
  waitForSitesEditReady,
} from '@/admin/tours/run-dashboard-nav-tour'
import { buildDocumentEditSteps } from '@/admin/tours/document-edit'
import { buildFormsEditSteps } from '@/admin/tours/forms-edit'
import { buildLexicalEditorSteps } from '@/admin/tours/lexical-editor'
import { buildMediaListSteps } from '@/admin/tours/media-list'
import { buildSitesEditSteps } from '@/admin/tours/sites-edit'
import { buildTaxonomyListSteps } from '@/admin/tours/taxonomy-list'
import { AdminTourPrompt } from '@/components/admin/AdminTourPrompt'
import { BlocksPickerTour } from '@/components/admin/BlocksPickerTour'
import { FeatureHint } from '@/components/admin/FeatureHint'

type PromptState = {
  id: HelpId
  title: string
  body: string
}

type ActiveHint = {
  id: HelpId
  title: string
  body: string
  side?: 'top' | 'bottom' | 'left' | 'right'
  anchor: Element
}

function pathKey() {
  return `${window.location.pathname}?${window.location.search}`
}

function readAdminSiteSlug(): string {
  try {
    const match = document.cookie.match(new RegExp(`(?:^|; )${ADMIN_SITE_COOKIE}=([^;]*)`))
    return match ? decodeURIComponent(match[1]) : MAIN_SITE_SLUG
  } catch {
    return MAIN_SITE_SLUG
  }
}

function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve) => {
    if (signal?.aborted) {
      resolve()
      return
    }
    const t = window.setTimeout(() => resolve(), ms)
    signal?.addEventListener('abort', () => {
      window.clearTimeout(t)
      resolve()
    })
  })
}

function isDriverTourActive() {
  if (typeof document === 'undefined') return false
  return document.body.classList.contains('driver-active')
}

function hintEligible(defId: HelpId, slug: string | null, siteSlug: string): boolean {
  if (defId === HINT_IDS.listViewCustomize) return isCollectionListPath()
  if (defId === HINT_IDS.workshopMainOrder) {
    return isCollectionListPath() && slug === 'workshopy' && siteSlug === MAIN_SITE_SLUG
  }
  if (defId === HINT_IDS.lideListOrder) {
    return isCollectionListPath() && slug === 'lide'
  }
  if (defId === HINT_IDS.projektyMainOnly) {
    return slug === 'projekty' && (isCollectionListPath() || isContentDocumentPath())
  }
  if (defId === HINT_IDS.siteSettingsRedirects) {
    return (
      isSiteSettingsCollectionPath() || window.location.search.includes('siteSettings=')
    )
  }
  if (defId === HINT_IDS.formsEmails || defId === HINT_IDS.formEmailTokens) {
    return isFormsDocumentPath()
  }
  if (
    defId === HINT_IDS.docLivePreview ||
    defId === HINT_IDS.docVersions ||
    defId === HINT_IDS.docSavePublish ||
    defId === HINT_IDS.docTabs ||
    defId === HINT_IDS.docShowOnMain ||
    defId === HINT_IDS.docWorkshopCalendar ||
    defId === HINT_IDS.homepageField ||
    defId === HINT_IDS.additionalColors ||
    defId === HINT_IDS.speakersFromPerson ||
    defId === HINT_IDS.externalLinkOg
  ) {
    if (!isContentDocumentPath()) return false
    if (defId === HINT_IDS.docWorkshopCalendar && slug !== 'kalendar' && slug !== 'workshopy') {
      return false
    }
    if (defId === HINT_IDS.homepageField && slug !== 'stranky') return false
    if (defId === HINT_IDS.speakersFromPerson && slug !== 'workshopy') return false
    return true
  }
  return false
}

/**
 * Route-aware tours + one-shot feature hints.
 * Prefs live on the user account (payload-preferences). Off entirely on mobile.
 */
export function AdminHelpProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const { getPreference, setPreference } = usePreferences()
  const [prompts, setPrompts] = useState<PromptState[]>([])
  const [hints, setHints] = useState<ActiveHint[]>([])
  const [prefsReady, setPrefsReady] = useState(false)
  const [mobileOff, setMobileOff] = useState(false)

  const tourRunningRef = useRef(false)
  const promptOpenRef = useRef(false)
  const deferredPromptsRef = useRef<HelpId[]>([])
  const pathKeyRef = useRef('')
  const abortRef = useRef<AbortController | null>(null)

  const clearHints = useCallback(() => setHints([]), [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia(HELP_MOBILE_MQ)
    const sync = () => {
      const off = mq.matches
      setMobileOff(off)
      if (off) {
        promptOpenRef.current = false
        setPrompts([])
        clearHints()
      }
    }
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [clearHints])

  useEffect(() => {
    if (!user) {
      resetHelpHydration()
      setPrefsReady(false)
      return
    }
    if (mobileOff) {
      setPrefsReady(false)
      clearHints()
      return
    }

    let cancelled = false
    setPrefsReady(false)
    void (async () => {
      try {
        const raw = await getPreference(HELP_PREF_KEY)
        if (cancelled) return
        hydrateHelpPrefs(raw, (prefs) => {
          void setPreference(HELP_PREF_KEY, prefs)
        })
        if (!cancelled) setPrefsReady(true)
      } catch {
        if (!cancelled) {
          hydrateHelpPrefs(null, (prefs) => {
            void setPreference(HELP_PREF_KEY, prefs)
          })
          setPrefsReady(true)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [user, mobileOff, getPreference, setPreference, clearHints])

  const tourBlocking = useCallback(() => {
    if (isDriverTourActive()) return true
    // Stale flag after nav mid-tour — trust DOM.
    if (tourRunningRef.current && !isDriverTourActive()) {
      tourRunningRef.current = false
    }
    return tourRunningRef.current
  }, [])

  const queryFirst = (selectors: string[]): Element | null => {
    for (const sel of selectors) {
      const el = document.querySelector(sel)
      if (el) return resolveHintAnchor(el)
    }
    return null
  }

  const collectHintsSync = useCallback((): ActiveHint[] => {
    if (isHelpDisabled() || tourBlocking() || promptOpenRef.current) return []

    const slug = collectionSlugFromPath()
    const siteSlug = readAdminSiteSlug()
    const next: ActiveHint[] = []

    for (const def of FEATURE_HINTS) {
      if (isDone(def.id)) continue
      if (!hintEligible(def.id, slug, siteSlug)) continue
      const el = queryFirst(def.selectors)
      if (!el) continue
      next.push({
        id: def.id,
        title: def.title,
        body: def.id === HINT_IDS.docTabs ? tabsHintBody(slug) : def.body,
        side: def.side,
        anchor: el,
      })
    }
    return next
  }, [tourBlocking])

  /** Sync tips now; optionally one short parallel wait for late DOM (not per-hint). */
  const showHints = useCallback(
    async (signal?: AbortSignal, opts?: { waitMs?: number }) => {
      if (isHelpDisabled() || tourBlocking() || promptOpenRef.current) {
        clearHints()
        return
      }

      const immediate = collectHintsSync()
      setHints(immediate)

      const waitMs = opts?.waitMs ?? 0
      if (waitMs <= 0 || signal?.aborted) return

      const slug = collectionSlugFromPath()
      const siteSlug = readAdminSiteSlug()
      const foundIds = new Set(immediate.map((h) => h.id))
      const missing = FEATURE_HINTS.filter(
        (def) =>
          !foundIds.has(def.id) && !isDone(def.id) && hintEligible(def.id, slug, siteSlug),
      )
      if (missing.length === 0) return

      const lateRaw: Array<ActiveHint | null> = await Promise.all(
        missing.map(async (def) => {
          const raw = await waitForAnySelector(def.selectors, { signal, timeoutMs: waitMs })
          if (!raw || signal?.aborted) return null
          return {
            id: def.id,
            title: def.title,
            body: def.id === HINT_IDS.docTabs ? tabsHintBody(slug) : def.body,
            side: def.side,
            anchor: resolveHintAnchor(raw),
          }
        }),
      )
      const late = lateRaw.filter((h): h is ActiveHint => h != null)

      if (signal?.aborted || isHelpDisabled() || tourBlocking() || promptOpenRef.current) return
      if (late.length === 0) return
      setHints((cur) => {
        const ids = new Set(cur.map((h) => h.id))
        return [...cur, ...late.filter((h) => !ids.has(h.id))]
      })
    },
    [clearHints, collectHintsSync, tourBlocking],
  )

  const setPromptList = useCallback((next: PromptState[]) => {
    promptOpenRef.current = next.length > 0
    setPrompts(next)
    if (next.length > 0) clearHints()
  }, [clearHints])

  const openLexicalPrompt = useCallback((): boolean => {
    if (isHelpDisabled() || tourBlocking()) return false
    if (isDone(TOUR_IDS.lexicalEditor) || isPromptDeclined(TOUR_IDS.lexicalEditor)) return false
    const copy = TOUR_PROMPTS[TOUR_IDS.lexicalEditor]
    if (!copy) return false
    setPromptList([copy])
    return true
  }, [setPromptList, tourBlocking])

  /** After route tour / on doc pages with toolbar — opt-in Lexical once. */
  const tryPromptLexical = useCallback(
    async (signal?: AbortSignal): Promise<boolean> => {
      if (isHelpDisabled() || tourBlocking() || promptOpenRef.current) return false
      if (isDone(TOUR_IDS.lexicalEditor) || isPromptDeclined(TOUR_IDS.lexicalEditor)) return false
      if (!pageMayHaveLexicalToolbar()) return false
      const ready = await waitForLexicalReady(signal)
      if (!ready || signal?.aborted) return false
      if (isHelpDisabled() || tourBlocking() || promptOpenRef.current) return false
      return openLexicalPrompt()
    },
    [openLexicalPrompt, tourBlocking],
  )

  const endTour = useCallback(() => {
    tourRunningRef.current = false
    void (async () => {
      const deferred = deferredPromptsRef.current
        .map((id) => TOUR_PROMPTS[id])
        .filter(
          (p): p is PromptState =>
            Boolean(p) && !isDone(p!.id) && !isPromptDeclined(p!.id),
        )
      deferredPromptsRef.current = []
      if (deferred.length > 0) {
        setPromptList(deferred)
        return
      }
      if (await tryPromptLexical()) return
      void showHints()
    })()
  }, [setPromptList, showHints, tryPromptLexical])

  const beginTour = useCallback(
    async (id: HelpId, signal?: AbortSignal) => {
      if (signal?.aborted || isHelpDisabled()) return
      tourRunningRef.current = true
      setPromptList([])
      clearHints()

      const start = (ok: boolean) => {
        if (!ok) endTour()
      }

      if (id === TOUR_IDS.dashboardNav) {
        const ready = await waitForNavReady(signal)
        if (!ready || signal?.aborted) return endTour()
        await sleep(250, signal)
        if (signal?.aborted) return endTour()
        start(startDashboardNavTour(endTour))
        return
      }

      if (id === TOUR_IDS.documentEditPanes) {
        const ready = await waitForDocumentEditReady(signal)
        if (!ready || signal?.aborted) return endTour()
        await sleep(300, signal)
        if (signal?.aborted) return endTour()
        start(startHelpTour({ id, steps: buildDocumentEditSteps(), minSteps: 2, onEnd: endTour }))
        return
      }

      if (id === TOUR_IDS.formsEdit) {
        const ready = await waitForFormsEditReady(signal)
        if (!ready || signal?.aborted) return endTour()
        await sleep(300, signal)
        if (signal?.aborted) return endTour()
        start(startHelpTour({ id, steps: buildFormsEditSteps(), minSteps: 2, onEnd: endTour }))
        return
      }

      if (id === TOUR_IDS.sitesEdit) {
        const ready = await waitForSitesEditReady(signal)
        if (!ready || signal?.aborted) return endTour()
        await sleep(300, signal)
        if (signal?.aborted) return endTour()
        start(startHelpTour({ id, steps: buildSitesEditSteps(), minSteps: 2, onEnd: endTour }))
        return
      }

      if (id === TOUR_IDS.mediaList) {
        const ready = await waitForListReady(signal)
        if (!ready || signal?.aborted) return endTour()
        await sleep(250, signal)
        if (signal?.aborted) return endTour()
        start(startHelpTour({ id, steps: buildMediaListSteps(), minSteps: 2, onEnd: endTour }))
        return
      }

      if (id === TOUR_IDS.taxonomyList) {
        const ready = await waitForListReady(signal)
        if (!ready || signal?.aborted) return endTour()
        await sleep(250, signal)
        if (signal?.aborted) return endTour()
        start(startHelpTour({ id, steps: buildTaxonomyListSteps(), minSteps: 2, onEnd: endTour }))
        return
      }

      if (id === TOUR_IDS.lexicalEditor) {
        const ready = await waitForLexicalReady(signal)
        if (!ready || signal?.aborted) return endTour()
        await sleep(200, signal)
        if (signal?.aborted) return endTour()
        start(startHelpTour({ id, steps: buildLexicalEditorSteps(), minSteps: 3, onEnd: endTour }))
        return
      }

      endTour()
    },
    [clearHints, endTour, setPromptList],
  )

  const runForPath = useCallback(
    (force = false) => {
      const key = pathKey()
      if (!force && pathKeyRef.current === key) return
      pathKeyRef.current = key

      abortRef.current?.abort()
      const ac = new AbortController()
      abortRef.current = ac
      const signal = ac.signal

      setPromptList([])
      clearHints()

      // Mid-tour navigation — don't leave tips permanently blocked.
      if (!isDriverTourActive()) tourRunningRef.current = false

      void (async () => {
        if (isHelpDisabled()) return

        if (isAdminDashboardPath() && consumeForce(TOUR_IDS.dashboardNav)) {
          await beginTour(TOUR_IDS.dashboardNav, signal)
          return
        }

        const pushIfEligible = (id: HelpId, list: PromptState[]) => {
          if (isDone(id) || isPromptDeclined(id)) return
          const copy = TOUR_PROMPTS[id]
          if (copy) list.push(copy)
        }

        const next: PromptState[] = []

        if (isAdminDashboardPath()) {
          pushIfEligible(TOUR_IDS.dashboardNav, next)
        } else if (isFormsDocumentPath()) {
          pushIfEligible(TOUR_IDS.formsEdit, next)
        } else if (isSitesDocumentPath()) {
          pushIfEligible(TOUR_IDS.sitesEdit, next)
        } else if (isMediaListPath()) {
          pushIfEligible(TOUR_IDS.mediaList, next)
        } else if (isTaxonomyListPath()) {
          pushIfEligible(TOUR_IDS.taxonomyList, next)
        } else if (isContentDocumentPath()) {
          pushIfEligible(TOUR_IDS.documentEditPanes, next)
        }

        // Show route tour immediately — don't wait on Lexical toolbar mount.
        if (signal.aborted) return
        if (next.length > 0) setPromptList(next)

        // Lexical joins the dock when toolbar is ready (may sit beside route tour).
        if (pageMayHaveLexicalToolbar()) {
          const lexicalOk =
            !isDone(TOUR_IDS.lexicalEditor) && !isPromptDeclined(TOUR_IDS.lexicalEditor)
          if (lexicalOk) {
            const ready = await waitForLexicalReady(signal)
            if (ready && !signal.aborted) {
              const copy = TOUR_PROMPTS[TOUR_IDS.lexicalEditor]
              if (
                copy &&
                !isDone(TOUR_IDS.lexicalEditor) &&
                !isPromptDeclined(TOUR_IDS.lexicalEditor)
              ) {
                setPrompts((cur) => {
                  if (cur.some((p) => p.id === copy.id)) return cur
                  promptOpenRef.current = true
                  clearHints()
                  return [...cur, copy]
                })
                return
              }
            }
          }
        }

        if (signal.aborted) return
        if (promptOpenRef.current) return

        // Instant markers for DOM already there; ≤250ms parallel wait for late mounts.
        await showHints(signal, { waitMs: 250 })
      })()
    },
    [beginTour, clearHints, setPromptList, showHints],
  )

  useEffect(() => {
    if (!user || typeof window === 'undefined') return
    if (mobileOff || !prefsReady || !isHelpHydrated()) {
      clearHints()
      setPromptList([])
      return
    }

    pathKeyRef.current = ''
    runForPath(true)

    const onPop = () => {
      pathKeyRef.current = ''
      runForPath(true)
    }
    window.addEventListener('popstate', onPop)

    let last = pathKey()
    const poll = window.setInterval(() => {
      const next = pathKey()
      if (next !== last) {
        last = next
        pathKeyRef.current = ''
        runForPath(true)
      }
    }, 400)

    return () => {
      abortRef.current?.abort()
      window.removeEventListener('popstate', onPop)
      window.clearInterval(poll)
    }
  }, [user, prefsReady, mobileOff, runForPath, clearHints, setPromptList])

  const onAccept = (id: HelpId) => {
    deferredPromptsRef.current = prompts.filter((p) => p.id !== id).map((p) => p.id)
    setPromptList([])
    void beginTour(id)
  }

  const onDecline = (id: HelpId) => {
    markPromptDeclined(id)
    markDone(id)
    setPrompts((cur) => {
      const next = cur.filter((p) => p.id !== id)
      promptOpenRef.current = next.length > 0
      if (next.length === 0) {
        void showHints(undefined, { waitMs: 0 })
      }
      return next
    })
  }

  return (
    <>
      {children}
      <div className="nazemi-tour-prompts" id="nazemi-tour-prompt-dock">
        {prompts.map((p) => (
          <AdminTourPrompt
            body={p.body}
            descId={`nazemi-tour-prompt-desc-${p.id}`}
            key={p.id}
            onAccept={() => onAccept(p.id)}
            onDecline={() => onDecline(p.id)}
            title={p.title}
            titleId={`nazemi-tour-prompt-title-${p.id}`}
          />
        ))}
      </div>
      {!tourBlocking() && prompts.length === 0
        ? hints.map((h) => (
            <FeatureHint
              key={h.id}
              anchor={h.anchor}
              body={h.body}
              onDismiss={() => {
                markDone(h.id)
                setHints((cur) => cur.filter((x) => x.id !== h.id))
              }}
              side={h.side}
              title={h.title}
            />
          ))
        : null}
      {!mobileOff && prefsReady ? <BlocksPickerTour /> : null}
    </>
  )
}

/** @deprecated Prefer AdminHelpProvider */
export const AdminTourProvider = AdminHelpProvider
