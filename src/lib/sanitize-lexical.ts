import { hasText } from '@payloadcms/richtext-lexical/shared'
import type { SerializedEditorState, SerializedLexicalNode } from 'lexical'

type LexNode = SerializedLexicalNode & {
  children?: LexNode[]
  fields?: Record<string, unknown>
  text?: string
  type: string
}

/** Nodes that carry meaning without text children — never strip. */
const KEEP_TYPES = new Set([
  'block',
  'inlineBlock',
  'upload',
  'relationship',
  'horizontalrule',
  'table',
])

function hasValidType(node: unknown): node is LexNode {
  return (
    typeof node === 'object' &&
    node != null &&
    typeof (node as LexNode).type === 'string' &&
    Boolean((node as LexNode).type)
  )
}

/**
 * Drop nodes Lexical cannot parse (`type` missing/null) — prevents
 * `parseEditorState: type "undefined" + not found` in admin.
 * Also walks nested richText under block `fields`.
 */
export function scrubInvalidLexicalNodes(value: unknown): unknown {
  if (value == null || typeof value !== 'object') return value
  const doc = value as SerializedEditorState
  if (!doc.root || !Array.isArray(doc.root.children)) return value

  const scrub = (node: unknown): LexNode | null => {
    if (!hasValidType(node)) return null

    let next: LexNode = node
    if (Array.isArray(node.children)) {
      const children = node.children
        .map((child) => scrub(child))
        .filter((child): child is LexNode => child != null)
      next = { ...next, children }
    }

    if (next.fields && typeof next.fields === 'object') {
      const fields: Record<string, unknown> = { ...next.fields }
      for (const [key, fieldVal] of Object.entries(fields)) {
        if (
          fieldVal &&
          typeof fieldVal === 'object' &&
          'root' in fieldVal &&
          (fieldVal as SerializedEditorState).root
        ) {
          fields[key] = scrubInvalidLexicalNodes(fieldVal)
        }
      }
      next = { ...next, fields }
    }

    return next
  }

  const children = (doc.root.children as unknown[])
    .map((child) => scrub(child))
    .filter((child): child is LexNode => child != null)

  return {
    ...doc,
    root: {
      ...doc.root,
      children,
    },
  }
}

/** Soft breaks / tabs — keep as leaves; ignore when checking “empty” parent. */
function isIgnorableInline(node: LexNode): boolean {
  return node.type === 'linebreak' || node.type === 'tab'
}

function isWhitespaceOnlyText(node: LexNode): boolean {
  if (isIgnorableInline(node)) return true
  if (node.type === 'text') return !String(node.text ?? '').trim()
  return false
}

function sanitizeNode(node: LexNode): LexNode | null {
  if (!hasValidType(node)) return null
  if (KEEP_TYPES.has(node.type)) return node
  // Keep Shift+Enter soft breaks (was wrongly stripped as whitespace-only leaves).
  if (isIgnorableInline(node)) return node

  if (Array.isArray(node.children)) {
    const children = node.children
      .map((child) => sanitizeNode(child))
      .filter((child): child is LexNode => child != null)

    if (node.type === 'paragraph' || node.type === 'heading') {
      if (!children.length) return null
      if (children.every(isWhitespaceOnlyText)) return null
      return { ...node, children }
    }

    if (node.type === 'listitem') {
      if (!children.length) return null
      if (children.every(isWhitespaceOnlyText)) return null
      return { ...node, children }
    }

    if (node.type === 'list' || node.type === 'quote') {
      if (!children.length) return null
      return { ...node, children }
    }

    if (node.type === 'link' || node.type === 'autolink') {
      if (!children.length) return null
      if (children.every(isWhitespaceOnlyText)) return null
      return { ...node, children }
    }

    return { ...node, children }
  }

  if (isWhitespaceOnlyText(node)) return null
  return node
}

/**
 * Strip empty paragraphs / whitespace-only nodes on save.
 * Fully empty editor → `null` (Payload-recommended; pairs with `hasText`).
 */
export function sanitizeLexicalOnSave(value: unknown): null | SerializedEditorState {
  if (value == null) return null
  if (typeof value !== 'object') return null
  const scrubbed = scrubInvalidLexicalNodes(value) as SerializedEditorState
  if (!scrubbed.root || !Array.isArray(scrubbed.root.children)) return scrubbed

  const children = (scrubbed.root.children as LexNode[])
    .map((child) => sanitizeNode(child))
    .filter((child): child is LexNode => child != null)

  const next = {
    ...scrubbed,
    root: {
      ...scrubbed.root,
      children,
    },
  } as SerializedEditorState

  if (!hasText(next) && !children.some((c) => KEEP_TYPES.has(c.type))) {
    return null
  }

  return next
}
