import type { DriveStep } from 'driver.js'

import { draftsToSteps, findTabButton, type StepDraft } from '@/admin/tours/step-utils'

/** Sites document tour — tabs + site settings relationship. */
export function buildSitesEditSteps(): DriveStep[] {
  const drafts: StepDraft[] = [
    {
      element: findTabButton('Obecné') ?? document.querySelector('.tabs-field') ?? undefined,
      title: 'Obecné',
      description:
        'Název, slug, typ webu (hlavní / sub) a způsob zveřejnění (parametr, subdoména, vlastní doména). Pozor, tyto nastavení můžou způsobit nefunkčnost webu, není li na úrovni serveru nastaven správný routing domény nebo subdomény.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: findTabButton('Branding') ?? undefined,
      title: 'Branding',
      description:
        'Logo, favicon, barvy webu. Hlavní a doplňkové barvy se propisují do celé administrace a definují, jaké barvy se dají použít pro CTA tlačítka, text nebo pozadí bloků.',
      side: 'bottom',
      align: 'start',
    },
    {
      element:
        findTabButton('Navigace') ??
        findTabButton('Kontakt') ??
        findTabButton('Patička') ??
        undefined,
      title: 'Navigace, Kontakt, Patička',
      description:
        'Tyto záložky jsou totéž, co položky Navigace / Kontakt / Patička v bočním menu.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: findTabButton('Funkcionalita') ?? undefined,
      title: 'Funkcionalita',
      description:
        'Povolené sekce a jejich názvy na webu. Vypnutá sekce zmizí z menu i z adminu pro tento web. Sekce můžete pro jednotlivé weby přejmenovat a přidat k nim krátký úvod, aby uživatelé lépe porozuměli obsahu.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: findTabButton('Meta') ?? undefined,
      title: 'Meta',
      description: 'Výchozí SEO webu — titulek, popis, sdílený obrázek, canonical, noindex.',
      side: 'bottom',
      align: 'start',
    },
  ]

  return draftsToSteps(drafts)
}
