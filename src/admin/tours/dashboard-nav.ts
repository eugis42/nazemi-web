import type { DriveStep } from 'driver.js'

import {
  DASHBOARD_NAV_TOUR_DONE_KEY as DASHBOARD_NAV_TOUR_STORAGE_KEY,
  DASHBOARD_NAV_TOUR_ID,
} from '@/admin/help/storage'
import { isAdminDashboardPath } from '@/admin/help/routes'
import {
  ADMIN_NAV_ADMINISTRATION,
  ADMIN_NAV_FORMS,
  ADMIN_NAV_MEDIA,
  ADMIN_NAV_SITE_CONTENT,
  ADMIN_NAV_SITE_SETTINGS,
  ADMIN_NAV_TAGS,
} from '@/lib/admin-nav-groups'

export { DASHBOARD_NAV_TOUR_STORAGE_KEY, DASHBOARD_NAV_TOUR_ID, isAdminDashboardPath }

function findNavGroupByLabelPrefix(prefix: string): Element | undefined {
  const wrap = document.querySelector('.nav__wrap')
  if (!wrap) return undefined

  for (const group of wrap.querySelectorAll(':scope > .nav-group')) {
    if (!(group instanceof HTMLElement)) continue
    if (group.classList.contains('nazemi-nav-hidden')) continue

    const label = group.querySelector('.nav-group__label')
    const text = label?.textContent?.trim() ?? ''
    if (text === prefix || text.startsWith(`${prefix} `)) {
      const toggle = group.querySelector('button.nav-group__toggle, .nav-group__toggle')
      if (toggle instanceof HTMLElement && group.classList.contains('nav-group--collapsed')) {
        toggle.click()
      }
      return group
    }
  }
  return undefined
}

type StepDraft = {
  element: Element | string | undefined
  title: string
  description: string
  side?: 'left' | 'right' | 'top' | 'bottom'
  align?: 'start' | 'center' | 'end'
}

/** Resolve Czech sidebar tour steps against the live admin DOM. */
export function buildDashboardNavSteps(): DriveStep[] {
  const drafts: StepDraft[] = [
    {
      element: document.querySelector('.nav') ?? undefined,
      title: 'Boční panel',
      description:
        'Tady je celá navigace administrace. Skupiny nahoře patří k vybranému webu, níže jsou společné sekce (média, tagy, správa).',
      side: 'right',
      align: 'start',
    },
    {
      element: document.querySelector('[data-tour="admin-site-switcher"]') ?? undefined,
      title: 'Přepínač webů',
      description:
        'Vyberte, který web právě upravujete (hlavní NaZemi nebo sub-web). Obsah ve skupinách „Obsah webu“ a „Nastavení webu“ se filtruje podle této volby.',
      side: 'right',
      align: 'start',
    },
    {
      element: findNavGroupByLabelPrefix(ADMIN_NAV_SITE_CONTENT),
      title: 'Obsah webu',
      description: 'Zde je veškerý hlavní obsah vybraného webu.',
    },
    {
      element: findNavGroupByLabelPrefix(ADMIN_NAV_FORMS),
      title: 'Formuláře',
      description:
        'Vytváření a zpráva formulářů. Najdete zde také přijaté odpovědi / poptávky pro aktuální web.',
    },
    {
      element: findNavGroupByLabelPrefix(ADMIN_NAV_SITE_SETTINGS),
      title: 'Nastavení webu',
      description: 'Navigace, kontakt a patička vybraného webu.',
    },
    {
      element: findNavGroupByLabelPrefix(ADMIN_NAV_MEDIA),
      title: 'Média',
      description:
        'Společná knihovna obrázků a souborů pro všechny weby. Tady zpravujete všechny nahrané soubory. Knihovna je sdílená pro všechny weby.',
    },
    {
      element: findNavGroupByLabelPrefix(ADMIN_NAV_TAGS),
      title: 'Kategorizace obsahu',
      description:
        'Štítky, typy publikací a cílové skupiny workshopů — filtry a taxonomie sdílené napříč všemi weby.',
    },
    {
      element: findNavGroupByLabelPrefix(ADMIN_NAV_ADMINISTRATION),
      title: 'Administrace',
      description: 'Weby, uživatelé a vyhledávací index.',
    },
    {
      element:
        document.querySelector('.nav .nav__controls, .nav__log-out') ??
        document.querySelector('.nav') ??
        undefined,
      title: 'Účet a ovládání panelu',
      description: 'V dolní části panelu najdete odhlášení.',
      side: 'right',
      align: 'end',
    },
    {
      element:
        document.querySelector('.dashboard, .template-default__wrap, main') ??
        document.querySelector('.template-default') ??
        undefined,
      title: 'Plocha administrace',
      description: 'Zde se zobrazí obsah sekce z bočního panelu, nebo editor obsahu.',
      side: 'left',
      align: 'center',
    },
  ]

  return drafts
    .filter((draft): draft is StepDraft & { element: Element | string } => Boolean(draft.element))
    .map((draft) => ({
      element: draft.element,
      popover: {
        title: draft.title,
        description: draft.description,
        side: draft.side ?? 'right',
        align: draft.align ?? 'start',
      },
    }))
}
