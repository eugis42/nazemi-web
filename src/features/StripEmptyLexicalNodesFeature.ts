import { createServerFeature } from '@payloadcms/richtext-lexical'

import { sanitizeLexicalOnSave, scrubInvalidLexicalNodes } from '@/lib/sanitize-lexical'

/**
 * Payload has no “strip empty paragraphs” editor setting.
 * Docs recommend field `beforeChange` + `hasText` — this feature registers that
 * hook on every richText using our Lexical editor (root + nested).
 * afterRead also drops typeless nodes so admin does not crash on bad JSON.
 */
export const StripEmptyLexicalNodesFeature = createServerFeature({
  feature: {
    hooks: {
      afterRead: [({ value }) => scrubInvalidLexicalNodes(value) as typeof value],
      beforeChange: [({ value }) => sanitizeLexicalOnSave(value)],
    },
  },
  key: 'stripEmptyLexicalNodes',
})
