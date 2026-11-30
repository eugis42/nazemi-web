import { JSDOM } from 'jsdom'
import { describe, expect, it } from 'vitest'

import { sanitizeSvgElement } from '@/lib/sanitize-svg'

describe('sanitizeSvgElement', () => {
  it('strips script, handlers, and external hrefs', () => {
    const dom = new JSDOM(
      `<svg xmlns="http://www.w3.org/2000/svg">
        <script>alert(1)</script>
        <path d="M0 0" onclick="evil()" />
        <use href="https://evil.example/x.svg#a" />
        <a href="javascript:alert(1)"><path d="M1 1" /></a>
        <path id="ok" d="M2 2" />
      </svg>`,
      { contentType: 'image/svg+xml' },
    )
    const svg = dom.window.document.documentElement
    expect(sanitizeSvgElement(svg)).toBe(true)
    expect(svg.querySelector('script')).toBeNull()
    expect(svg.querySelector('path')?.getAttribute('onclick')).toBeNull()
    expect(svg.querySelector('use')?.getAttribute('href')).toBeNull()
    expect(svg.querySelector('a')?.getAttribute('href')).toBeNull()
    expect(svg.querySelector('#ok')).toBeTruthy()
  })
})
