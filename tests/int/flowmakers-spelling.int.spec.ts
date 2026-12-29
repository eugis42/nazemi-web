import { describe, expect, it } from 'vitest'

import {
  countFlowMakersMisspellings,
  fixFlowMakers,
  fixFlowMakersInLexical,
} from '@/lib/flowmakers-spelling'

describe('fixFlowMakers', () => {
  it.each([
    ['Flow Makers', 'FlowMakers'],
    ['Flow makers', 'FlowMakers'],
    ['Flowmakers', 'FlowMakers'],
    ['flow makers', 'FlowMakers'],
    ['Flow\u00a0Makers', 'FlowMakers'],
    ['S Flowmakers.', 'S FlowMakers.'],
    ['Foto: Archiv Flowmakers', 'Foto: Archiv FlowMakers'],
    ['Komunita „Flow Makers“, z.s. a Flow Makers!', 'Komunita „FlowMakers“, z.s. a FlowMakers!'],
    ['Kontakt Flow Makers — flowmakers@nazemi.cz', 'Kontakt FlowMakers — flowmakers@nazemi.cz'],
  ])('changes %s', (from, to) => {
    expect(fixFlowMakers(from)).toBe(to)
  })

  it.each([
    'FlowMakers',
    'flowmakers',
    'flow-makers',
    'https://flowmakers.nazemi.cz',
    'https://example.org/Flowmakers',
    'mailto:Flowmakers@nazemi.cz',
    'Flowmakers.nazemi.cz',
    '?site=flowmakers',
    'Flowmakers-bg.svg',
    'Flowmakers.png',
    'favicon-Flowmakers.webp',
    'Flowmakers_logo',
    '/projekty/flow-makers',
  ])('keeps %s', (value) => {
    expect(fixFlowMakers(value)).toBe(value)
    expect(countFlowMakersMisspellings(value)).toBe(0)
  })
})

describe('fixFlowMakersInLexical', () => {
  it('changes text and block labels, keeps urls, ids and other keys', () => {
    const input = {
      root: {
        children: [
          { type: 'text', text: 'Flow Makers' },
          {
            type: 'link',
            fields: { url: 'https://example.org/?q=Flowmakers', linkType: 'custom' },
            children: [{ type: 'text', text: 'na web Flowmakers' }],
          },
          {
            type: 'block',
            fields: {
              blockType: 'threeColumns',
              id: 'Flowmakers',
              blockName: 'Flow makers v číslech',
              title: 'Lidé Flow Makers',
              columns: [{ actions: [{ label: 'Flow Makers', href: '/Flowmakers' }] }],
            },
          },
        ],
      },
    }
    const { value, changes } = fixFlowMakersInLexical(input)
    expect(changes).toBe(5)
    const out = JSON.stringify(value)
    expect(out).toContain('"url":"https://example.org/?q=Flowmakers"')
    expect(out).toContain('"href":"/Flowmakers"')
    expect(out).toContain('"id":"Flowmakers"')
    expect(out).toContain('na web FlowMakers')
    expect(out).toContain('FlowMakers v číslech')
    expect(fixFlowMakersInLexical(value).changes).toBe(0)
  })
})
