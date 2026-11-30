'use client'

import {
  NON_BREAKING_SPACE,
  createClientFeature,
  toolbarFormatGroupWithItems,
} from '@payloadcms/richtext-lexical/client'
import {
  $getSelection,
  $isRangeSelection,
} from '@payloadcms/richtext-lexical/lexical'

import { NbspIcon } from '@/components/admin/lexical/NbspIcon'

const nbspToolbarGroups = [
  toolbarFormatGroupWithItems([
    {
      ChildComponent: NbspIcon,
      key: 'nbsp',
      label: 'Pevná mezera',
      onSelect: ({ editor }) => {
        editor.focus()
        editor.update(() => {
          const selection = $getSelection()
          if ($isRangeSelection(selection)) {
            selection.insertText(NON_BREAKING_SPACE)
          }
        })
      },
      order: 90,
    },
  ]),
]

export const NbspFeatureClient = createClientFeature({
  toolbarFixed: {
    groups: nbspToolbarGroups,
  },
  toolbarInline: {
    groups: nbspToolbarGroups,
  },
})
