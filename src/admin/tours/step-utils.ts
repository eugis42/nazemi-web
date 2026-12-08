import type { DriveStep } from 'driver.js'

export type StepDraft = {
  element: Element | string | undefined
  title: string
  description: string
  side?: 'left' | 'right' | 'top' | 'bottom'
  align?: 'start' | 'center' | 'end'
}

export function draftsToSteps(drafts: StepDraft[]): DriveStep[] {
  return drafts
    .filter((draft): draft is StepDraft & { element: Element | string } => Boolean(draft.element))
    .map((draft) => ({
      element: draft.element,
      popover: {
        title: draft.title,
        description: draft.description,
        side: draft.side ?? 'bottom',
        align: draft.align ?? 'start',
      },
    }))
}

/** Find a tabs-field tab button by visible Czech label. */
export function findTabButton(label: string): Element | undefined {
  for (const btn of document.querySelectorAll('.tabs-field__tab-button')) {
    if (!(btn instanceof HTMLElement)) continue
    if (btn.textContent?.trim() === label) return btn
  }
  return undefined
}

export function findNavGroupByLabelPrefix(prefix: string): Element | undefined {
  const wrap = document.querySelector('.nav__wrap')
  if (!wrap) return undefined

  for (const group of wrap.querySelectorAll(':scope > .nav-group')) {
    if (!(group instanceof HTMLElement)) continue
    if (group.classList.contains('nazemi-nav-hidden')) continue
    const text = group.querySelector('.nav-group__label')?.textContent?.trim() ?? ''
    if (text === prefix || text.startsWith(`${prefix} `)) return group
  }
  return undefined
}
