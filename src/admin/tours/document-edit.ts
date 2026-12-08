import type { DriveStep } from 'driver.js'

import { draftsToSteps, type StepDraft } from '@/admin/tours/step-utils'

/** Resolve document-edit pane tour against live DOM. */
export function buildDocumentEditSteps(): DriveStep[] {
  const drafts: StepDraft[] = [
    {
      element: document.querySelector('.document-fields') ?? undefined,
      title: 'Hlavní sloupec',
      description:
        'Tady najdete obsah — je rozdělen do záložek pro lepší přehled (Obsah, CTA, Meta…).',
      side: 'right',
      align: 'start',
    },
    {
      element: document.querySelector('.document-fields__sidebar') ?? undefined,
      title: 'Postranní panel',
      description: 'Web, média, štítky, a definice mateřského webu, kam obsah patří.',
      side: 'left',
      align: 'start',
    },
    {
      element:
        document.querySelector('[data-tour="doc-save-publish"]') ??
        document.querySelector('.doc-controls') ??
        undefined,
      title: 'Horní lišta',
      description:
        'Uložení konceptu, publikace a stav dokumentu. Koncept není veřejný, publikace ano.',
      side: 'bottom',
      align: 'end',
    },
    {
      element:
        document.querySelector('[data-tour="doc-live-preview"]') ??
        document.querySelector('.live-preview-toggler') ??
        undefined,
      title: 'Živý náhled',
      description: 'Otevře náhled konceptu na webu bez publikování. Hodí se před zveřejněním.',
      side: 'bottom',
      align: 'end',
    },
    {
      element:
        document.querySelector('[data-tour="doc-versions"]') ??
        document.querySelector('a[href*="/versions"]') ??
        undefined,
      title: 'Verze',
      description:
        'Historie uložených stavů — porovnání a obnova starší verze. Ne vždy je poslední verze stejná jak ta publikovaná - zde jednoduše zjistíte aktuální stav.',
      side: 'bottom',
      align: 'start',
    },
    {
      element:
        document.querySelector('.document-fields__sidebar #field-site') ??
        document.querySelector('#field-site') ??
        undefined,
      title: 'Přepínač webu',
      description:
        'Určuje, na který web patří tento obsah. Patří-li na některý sub-web, můžete jej zde jednoduše zobrazit i na hlavním webu NaZemi. Odkaz na obsah odvede uživatele z hlavního webu na sub-web.',
      side: 'left',
      align: 'start',
    },
  ]

  return draftsToSteps(drafts)
}
