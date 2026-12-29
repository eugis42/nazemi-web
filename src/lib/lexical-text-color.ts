/**
 * Lexical colour tokens (TextStateFeature). The token colours the underline;
 * the text itself stays in the site's main colour. `ground` = plain text.
 * Shared by admin editor + FE converter — no Payload imports (RSC-safe).
 *
 * Stored on text nodes as `$: { color: '<token>' }` — never free hex.
 * CSS uses site vars (`--color-ground` / `--color-extra-N`) so FE remaps per site.
 */
export const TEXT_COLOR_STATE_KEY = 'color' as const

/** Brand slots remapped by site primary / accent. */
export const TEXT_COLOR_BRAND_TOKENS = ['ground', 'green'] as const

/** Doplňkové barvy slots — index into site.additionalColors. */
export const TEXT_COLOR_EXTRA_SLOTS = 12 as const

export type TextColorBrandToken = (typeof TEXT_COLOR_BRAND_TOKENS)[number]
export type TextColorExtraToken = `extra-${number}`
export type TextColorToken = TextColorBrandToken | TextColorExtraToken

type StyleObject = {
  'text-decoration-color'?: string
  'text-decoration-line'?: 'underline'
  'text-decoration-thickness'?: string
}

/** Same weight as `.hero-underline-*`; the px floor keeps body text readable. */
export const TEXT_UNDERLINE_THICKNESS = 'max(2px, 0.08em)'

export type TextColorStateValue = {
  css: StyleObject
  label: string
}

export type TextColorStateConfig = Record<string, TextColorStateValue>

function underlineSwatch(token: string, label: string): TextColorStateValue {
  return { label, css: textUnderlineCss(token) }
}

/** TextStateFeature `state.color` map. */
export function buildTextColorState(): TextColorStateConfig {
  const color: TextColorStateConfig = {
    ground: underlineSwatch('ground', 'Bez podtržení'),
    green: underlineSwatch('green', 'Podtržení: akcent'),
  }
  for (let i = 0; i < TEXT_COLOR_EXTRA_SLOTS; i += 1) {
    color[`extra-${i}`] = underlineSwatch(`extra-${i}`, `Podtržení: doplňková ${i + 1}`)
  }
  return color
}

export const textColorState = {
  [TEXT_COLOR_STATE_KEY]: buildTextColorState(),
} as const

export function isTextColorToken(value: string): value is TextColorToken {
  if ((TEXT_COLOR_BRAND_TOKENS as readonly string[]).includes(value)) return true
  const m = /^extra-(\d+)$/.exec(value)
  if (!m) return false
  const n = Number(m[1])
  return Number.isInteger(n) && n >= 0 && n < TEXT_COLOR_EXTRA_SLOTS
}

/** Resolve token → CSS color of the accent. */
export function textColorCss(token: string): string | undefined {
  if (!isTextColorToken(token)) return undefined
  return `var(--color-${token})`
}

/** Underline declarations (hyphenated) for a token; empty for plain text. */
export function textUnderlineCss(token: string): StyleObject {
  const color = textColorCss(token)
  if (!color || token === 'ground') return {}
  return {
    'text-decoration-color': color,
    'text-decoration-line': 'underline',
    'text-decoration-thickness': TEXT_UNDERLINE_THICKNESS,
  }
}

/** Build inline style vars for site.additionalColors → `--color-extra-N`. */
export function additionalColorsToCssVars(
  additionalColors: { value?: string | null }[] | null | undefined,
): Record<string, string> {
  const out: Record<string, string> = {}
  const list = Array.isArray(additionalColors) ? additionalColors : []
  for (let i = 0; i < TEXT_COLOR_EXTRA_SLOTS; i += 1) {
    const raw = list[i]?.value
    if (typeof raw === 'string' && raw.trim()) {
      out[`--color-extra-${i}`] = raw.trim()
    }
  }
  return out
}
