import type { DriveStep } from 'driver.js'

import { draftsToSteps, type StepDraft } from '@/admin/tours/step-utils'

/** Media library list tour. */
export function buildMediaListSteps(): DriveStep[] {
  const drafts: StepDraft[] = [
    {
      element:
        document.querySelector('.collection-list, .template-default__wrap, main') ?? undefined,
      title: 'Knihovna médií',
      description:
        'Společná pro všechny weby — obrázky a soubory sem nahráváte jednou a používáte napříč obsahem. Média se sem dají také nahrát přímu z editoru obsahu.',
      side: 'left',
      align: 'start',
    },
    {
      element:
        document.querySelector('.list-header, .collection-list__header, .btn') ??
        document.querySelector('.list-controls') ??
        undefined,
      title: 'Nahrání',
      description: 'Nové soubory přidáte tlačítkem Vytvořit / nahrát.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: document.querySelector('.list-controls') ?? undefined,
      title: 'Hledání a filtry',
      description: 'V seznamu najdete soubory podle názvu. Sloupce a filtry si můžete upravit.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: document.querySelector('.table, .collection-list') ?? undefined,
      title: 'Alt a autorství',
      description:
        'U média vyplňte alt (přístupnost) a případně autorství. Prázdný alt se při uložení doplní z názvu souboru, ale je dobré tam mít něco, co dobře popisuje obsah souboru.',
      side: 'top',
      align: 'start',
    },
  ]

  return draftsToSteps(drafts)
}
