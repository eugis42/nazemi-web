import type { DriveStep } from 'driver.js'

type StepDraft = {
  element: Element | string | undefined
  title: string
  description: string
  side?: 'left' | 'right' | 'top' | 'bottom'
  align?: 'start' | 'center' | 'end'
}

/** Forms edit tour — emphasize emails. */
export function buildFormsEditSteps(): DriveStep[] {
  const drafts: StepDraft[] = [
    {
      element:
        document.querySelector('#field-fields') ??
        document.querySelector('.blocks-field') ??
        document.querySelector('.document-fields') ??
        undefined,
      title: 'Pole formuláře',
      description: 'Zde sestavíte otázky a typy polí.',
      side: 'right',
      align: 'start',
    },
    {
      element:
        document.querySelector('#field-confirmationType') ??
        document.querySelector('#field-confirmationMessage') ??
        document.querySelector('#field-redirect') ??
        undefined,
      title: 'Po odeslání',
      description:
        'Zpráva, která se uživateli zobrazí přímo na stránce, nebo přesměrování na stránku webu.',
      side: 'bottom',
      align: 'start',
    },
    {
      element: document.querySelector('#field-emails') ?? undefined,
      title: 'E-mailová oznámení',
      description:
        'Tady nastavte příjemce. Bez e-mailů se po odeslání formuláře neodešle žádná notifikace — odpověď se pouze uloží do Odpovědí.',
      side: 'top',
      align: 'start',
    },
    {
      element:
        document.querySelector('#field-site') ??
        document.querySelector('.document-fields__sidebar') ??
        undefined,
      title: 'Web formuláře',
      description:
        'Formulář je přiřazen k jednomu z webů. Formulář lze použít pouze pro CTA tlačítka stejného webu.',
      side: 'left',
      align: 'start',
    },
  ]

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
