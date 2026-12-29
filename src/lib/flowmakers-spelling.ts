/**
 * Brand spelling in visible text is "FlowMakers".
 *
 * A match next to URL, email or file name characters is left alone, so domains,
 * slugs and file names keep their spelling. All-lowercase `flowmakers` and
 * `flow-makers` are identifiers and never match.
 */
const WRONG_SPELLING =
  /(?<![\p{L}\p{N}_\-./\\@=?#&%+:])(?:Flow[ \u00a0][Mm]akers|flow[ \u00a0]makers|Flowmakers)(?![\p{L}\p{N}_\-/\\@=&%+]|\.[\p{L}\p{N}])/gu

/** Keys of a Lexical tree that hold text people read. Everything else stays. */
const LEXICAL_TEXT_KEYS = new Set(['text', 'label', 'title', 'buttonLabel', 'blockName'])

export function countFlowMakersMisspellings(value: unknown): number {
  const text = typeof value === 'string' ? value : JSON.stringify(value ?? '')
  return text.match(WRONG_SPELLING)?.length ?? 0
}

export function fixFlowMakers(text: string): string {
  return text.replace(WRONG_SPELLING, 'FlowMakers')
}

/** Returns a copy of a Lexical JSON value with the spelling fixed, and the number of fixes. */
export function fixFlowMakersInLexical(value: unknown): { value: unknown; changes: number } {
  let changes = 0
  const walk = (node: unknown, key?: string): unknown => {
    if (typeof node === 'string') {
      if (!key || !LEXICAL_TEXT_KEYS.has(key)) return node
      changes += countFlowMakersMisspellings(node)
      return fixFlowMakers(node)
    }
    if (Array.isArray(node)) return node.map((item) => walk(item))
    if (node && typeof node === 'object') {
      return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, walk(v, k)]))
    }
    return node
  }
  return { value: walk(value), changes }
}
