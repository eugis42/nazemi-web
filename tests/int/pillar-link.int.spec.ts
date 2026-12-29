import { describe, expect, it } from 'vitest'

import { PillarsBlock } from '@/blocks/homepageBlocks'
import { resolvePillarLink } from '@/lib/pillar-link'

const legacy = { buttonLabel: 'Starý odkaz', href: '/stary', linkType: 'external' as const }

describe('pillar links', () => {
  it('falls back to the former single link while actions are empty', () => {
    for (const actions of [undefined, null, []]) {
      expect(resolvePillarLink({ ...legacy, actions }, 'nazemi')).toMatchObject({
        kind: 'link',
        label: 'Starý odkaz',
        newTab: false,
      })
    }
    expect(resolvePillarLink({}, 'nazemi')).toEqual({ kind: 'none' })
  })

  it('never lets the hidden former fields block a save', () => {
    const pillars = PillarsBlock.fields.find((field) => 'name' in field && field.name === 'pillars')
    const hidden = (pillars && 'fields' in pillars ? pillars.fields : []).filter(
      (field) => 'admin' in field && field.admin && 'hidden' in field.admin && field.admin.hidden,
    )
    expect(hidden.map((field) => 'name' in field && field.name)).toEqual([
      'buttonLabel',
      'linkType',
      'reference',
      'href',
    ])
    for (const field of hidden) {
      if (!('name' in field) || field.name === 'linkType') continue
      const validate = (field as { validate?: (...args: unknown[]) => unknown }).validate
      expect(validate?.(undefined, { siblingData: { title: 'Pilíř' } })).toBe(true)
    }
  })

  it('keeps a form as the fallback trigger', () => {
    expect(
      resolvePillarLink(
        { linkType: 'internal', reference: { relationTo: 'forms', value: 7 } },
        'nazemi',
      ),
    ).toMatchObject({ kind: 'form', formId: 7 })
  })

  it('uses a single action for the whole card instead of the former link', () => {
    expect(
      resolvePillarLink(
        { ...legacy, actions: [{ label: 'Nový', href: '/novy', variant: 'filled' }] },
        'nazemi',
      ),
    ).toMatchObject({ kind: 'link', label: 'Nový', variant: 'filled' })
  })

  it('draws separate buttons for two or more actions', () => {
    const link = resolvePillarLink(
      {
        ...legacy,
        actions: [
          { label: 'A', href: '/a' },
          { label: 'B', href: 'https://example.org' },
          { label: 'C', linkType: 'internal', reference: { relationTo: 'forms', value: 3 } },
        ],
      },
      'nazemi',
    )
    expect(link.kind).toBe('buttons')
    expect(link.kind === 'buttons' && link.actions.map((action) => action.label)).toEqual([
      'A',
      'B',
      'C',
    ])
  })
})
