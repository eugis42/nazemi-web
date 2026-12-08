import type { DriveStep } from 'driver.js'

import { draftsToSteps, type StepDraft } from '@/admin/tours/step-utils'

/** First visible fixed Lexical toolbar (skip nested/hidden). */
export function findLexicalToolbar(): HTMLElement | null {
  const all = document.querySelectorAll('.fixed-toolbar')
  for (const el of all) {
    if (!(el instanceof HTMLElement)) continue
    if (el.classList.contains('fixed-toolbar--hide')) continue
    if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') continue
    return el
  }
  return null
}

function q(toolbar: ParentNode, selectors: string[]): Element | undefined {
  for (const sel of selectors) {
    const el = toolbar.querySelector(sel)
    if (el) return el
  }
  return undefined
}

/** Resolve Lexical toolbar tour against live DOM. */
export function buildLexicalEditorSteps(): DriveStep[] {
  const toolbar = findLexicalToolbar()
  if (!toolbar) return []

  const drafts: StepDraft[] = [
    {
      element: q(toolbar, [
        '.toolbar-popup__dropdown-add',
        'button[aria-label="add dropdown"]',
      ]),
      title: 'Přidat (+)',
      description:
        'Vloží média, odkaz na záznam nebo vodorovnou čáru. Rychlé vložení bez bloků obsahu.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: q(toolbar, [
        '.toolbar-popup__dropdown-blocks',
        'button[aria-label="blocks dropdown"]',
      ]),
      title: 'Bloky',
      description:
        'Galerie, lidé, sloupce, rozbalovací a další embed bloky — sestavují bohatší obsah stránky.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: q(toolbar, [
        '.toolbar-popup__dropdown-text',
        'button[aria-label="text dropdown"]',
      ]),
      title: 'Text a nadpisy',
      description:
        'Odstavec, nadpisy (H2–H6), seznamy a citace. Nadpis první úrovně (H1) je rezervován pro titulek, zde používejte hierarchii od H2.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: q(toolbar, [
        '.toolbar-popup__dropdown-textState',
        'button[aria-label="textState dropdown"]',
      ]),
      title: 'Barvy textu',
      description:
        'Barvy z palety aktuálního webu (v sekci Branding). Označte text a vyberte barvu, nebo výchozí styl.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: q(toolbar, [
        '[data-button-key="nbsp"]',
        '.toolbar-popup__button-nbsp',
      ]),
      title: 'Pevná mezera',
      description:
        'Vloží nezlomitelnou mezeru (non-breaking space) mezi dvě slova, aby se nerozdělily na konci řádku.',
      side: 'bottom',
      align: 'end',
    },
  ]

  return draftsToSteps(drafts)
}
