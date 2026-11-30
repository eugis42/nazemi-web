/**
 * Strip scriptable SVG before inlining into the document (HeroBackdrop).
 * Keeps paths/shapes for line-draw; no DOMPurify dependency.
 */

const FORBIDDEN_TAGS = new Set([
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'link',
  'meta',
  'base',
  'handler',
  'set',
  'animate',
  'animatetransform',
  'animatemotion',
])

const FORBIDDEN_ATTR = /^(on|xmlns:xlink$)/i
const FORBIDDEN_ATTR_NAMES = new Set([
  'href',
  'xlink:href',
  'src',
  'data',
  'action',
  'formaction',
])

function isDangerousUrl(value: string): boolean {
  const v = value.trim()
  if (!v) return false
  if (/^javascript:/i.test(v)) return true
  if (/^data:/i.test(v) && !/^data:image\//i.test(v)) return true
  if (/^https?:/i.test(v) || v.startsWith('//')) return true
  return false
}

/**
 * Mutates `root` in place: remove forbidden nodes + attrs.
 * Returns false if the root was removed (should not happen for svg).
 */
export function sanitizeSvgElement(root: Element): boolean {
  const walk = (el: Element) => {
    const tag = el.tagName.toLowerCase().replace(/^.*:/, '')
    if (FORBIDDEN_TAGS.has(tag)) {
      el.remove()
      return
    }

    for (const attr of [...el.attributes]) {
      const name = attr.name
      const lower = name.toLowerCase()
      if (FORBIDDEN_ATTR.test(lower) || lower.startsWith('on')) {
        el.removeAttribute(name)
        continue
      }
      if (FORBIDDEN_ATTR_NAMES.has(lower) || lower.endsWith(':href')) {
        const val = attr.value || ''
        // Allow same-document fragment refs only (#pathId).
        if (isDangerousUrl(val) || (val.includes(':') && !val.startsWith('#'))) {
          if (!val.startsWith('#')) el.removeAttribute(name)
        }
      }
    }

    for (const child of [...el.children]) {
      walk(child)
    }
  }

  walk(root)
  return root.tagName.toLowerCase().replace(/^.*:/, '') === 'svg'
}
