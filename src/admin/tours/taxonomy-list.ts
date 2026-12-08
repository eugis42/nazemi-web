import type { DriveStep } from 'driver.js'

import { ADMIN_NAV_TAGS } from '@/lib/admin-nav-groups'
import { draftsToSteps, findNavGroupByLabelPrefix, type StepDraft } from '@/admin/tours/step-utils'
import { collectionSlugFromPath } from '@/admin/help/routes'

function taxonomyKindLabel(slug: string | null): string {
  if (slug === 'workshop-audiences') return 'cílové skupiny workshopů'
  if (slug === 'publication-types') return 'typy publikací'
  return 'témata (štítky)'
}

/** Shared tour for tags / workshop-audiences / publication-types lists. */
export function buildTaxonomyListSteps(): DriveStep[] {
  const slug = collectionSlugFromPath()
  const kind = taxonomyKindLabel(slug)

  const drafts: StepDraft[] = [
    {
      element: findNavGroupByLabelPrefix(ADMIN_NAV_TAGS) ?? document.querySelector('.nav') ?? undefined,
      title: 'Kategorizace obsahu',
      description:
        'Témata, cílové skupiny workshopů a typy publikací jsou společné napříč weby — nemění se přepnutím webu.',
      side: 'right',
      align: 'start',
    },
    {
      element:
        document.querySelector('.collection-list, .template-default__wrap, main') ?? undefined,
      title: 'Tato kolekce',
      description: `Právě prohlížíte ${kind}. Položky tu spravujete jednou a obsah pak na ně napojíte v editoru obsahu.`,
      side: 'left',
      align: 'start',
    },
    {
      element: document.querySelector('.list-controls') ?? undefined,
      title: 'Kde se použijí',
      description:
        'V editoru aktualit, workshopů, publikací atd. je přiřadíte jako štítky / publikum / typ — filtrují výpisy na webu.',
      side: 'bottom',
      align: 'start',
    },
  ]

  return draftsToSteps(drafts)
}
