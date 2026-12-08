import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  HELP_DISABLED_KEY,
  TOUR_IDS,
  clearAllDone,
  getHelpPrefs,
  hydrateHelpPrefs,
  isDone,
  isHelpDisabled,
  isHelpDisabledByUser,
  isHelpHydrated,
  markDone,
  markPromptDeclined,
  resetHelpHydration,
  setHelpDisabled,
} from '@/admin/help/storage'

describe('admin help storage (account prefs)', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    )
  })

  afterEach(() => {
    resetHelpHydration()
    try {
      localStorage?.clear?.()
    } catch {
      // ignore
    }
    vi.unstubAllGlobals()
  })

  it('hydrates from account value and persists mutations', async () => {
    const saved: unknown[] = []
    hydrateHelpPrefs(
      { disabled: false, done: [TOUR_IDS.dashboardNav], declined: [] },
      (prefs) => saved.push(prefs),
    )

    expect(isHelpHydrated()).toBe(true)
    expect(isDone(TOUR_IDS.dashboardNav)).toBe(true)
    expect(isHelpDisabledByUser()).toBe(false)
    expect(isHelpDisabled()).toBe(false)

    markDone(TOUR_IDS.lexicalEditor)
    markPromptDeclined(TOUR_IDS.formsEdit)
    setHelpDisabled(true)

    expect(isDone(TOUR_IDS.lexicalEditor)).toBe(true)
    expect(isHelpDisabledByUser()).toBe(true)
    expect(isHelpDisabled()).toBe(true)

    await new Promise((r) => setTimeout(r, 220))
    expect(saved.length).toBeGreaterThan(0)
    const last = saved.at(-1) as { disabled: boolean; done: string[]; declined: string[] }
    expect(last.disabled).toBe(true)
    expect(last.done).toContain(TOUR_IDS.lexicalEditor)
    expect(last.declined).toContain(TOUR_IDS.formsEdit)
  })

  it('migrates legacy localStorage once into account prefs', async () => {
    if (typeof localStorage === 'undefined') return

    localStorage.setItem(HELP_DISABLED_KEY, '1')
    localStorage.setItem(`nazemi-admin-help:done:${TOUR_IDS.mediaList}`, '1')

    const saved: unknown[] = []
    const { migratedFromBrowser } = hydrateHelpPrefs(null, (prefs) => saved.push(prefs))

    expect(migratedFromBrowser).toBe(true)
    expect(isHelpDisabledByUser()).toBe(true)
    expect(isDone(TOUR_IDS.mediaList)).toBe(true)
    expect(localStorage.getItem(HELP_DISABLED_KEY)).toBeNull()

    clearAllDone()
    expect(getHelpPrefs().done).toEqual([])
    expect(isHelpDisabledByUser()).toBe(false)

    await new Promise((r) => setTimeout(r, 220))
    expect(saved.length).toBeGreaterThan(0)
  })
})
