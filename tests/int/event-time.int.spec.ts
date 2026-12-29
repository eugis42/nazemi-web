import type { Where } from 'payload'
import { describe, expect, it } from 'vitest'

import { eventsWhere, isPastEvent, pickHomepageEvents, pragueDayStart } from '@/lib/event-time'

const now = new Date('2026-09-03T12:00:00+02:00')

/** Enough of the Payload query language to evaluate `eventsWhere` on one event. */
function matches(where: Where, doc: Record<string, string | null>): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (key === 'and') return (condition as Where[]).every((part) => matches(part, doc))
    if (key === 'or') return (condition as Where[]).some((part) => matches(part, doc))
    const [[operator, expected]] = Object.entries(condition as Record<string, unknown>)
    const value = doc[key]
    if (operator === 'exists') return (value != null) === expected
    if (value == null) return operator === 'not_equals'
    const difference = Date.parse(value) - Date.parse(expected as string)
    if (operator === 'less_than') return difference < 0
    if (operator === 'greater_than_equal') return difference >= 0
    if (operator === 'equals') return difference === 0
    if (operator === 'not_equals') return difference !== 0
    throw new Error(`Unknown operator ${operator}`)
  })
}

describe('past events', () => {
  it('keeps a running multi-day event upcoming', () => {
    expect(isPastEvent('2026-09-01T09:00:00+02:00', '2026-09-05T17:00:00+02:00', now)).toBe(false)
  })

  it('is over once an end earlier today has passed', () => {
    expect(isPastEvent('2026-09-03T08:00:00+02:00', '2026-09-03T11:00:00+02:00', now)).toBe(true)
  })

  it('lasts until the end of the start day without an end', () => {
    expect(isPastEvent('2026-09-03T08:00:00+02:00', null, now)).toBe(false)
    expect(isPastEvent('2026-09-02T23:30:00+02:00', null, now)).toBe(true)
  })

  it('cuts the day at Prague midnight, summer and winter', () => {
    expect(pragueDayStart(new Date('2026-09-02T22:30:00Z')).toISOString()).toBe(
      '2026-09-02T22:00:00.000Z',
    )
    expect(pragueDayStart(new Date('2026-12-31T23:30:00Z')).toISOString()).toBe(
      '2026-12-31T23:00:00.000Z',
    )
    // Clock change days: midnight still has the offset from before the change.
    expect(pragueDayStart(new Date('2026-03-29T12:00:00Z')).toISOString()).toBe(
      '2026-03-28T23:00:00.000Z',
    )
    expect(pragueDayStart(new Date('2026-10-25T12:00:00Z')).toISOString()).toBe(
      '2026-10-24T22:00:00.000Z',
    )
  })

  // Last day stored without a time: exactly midnight in Prague.
  const dateOnlyEnd = ['2027-03-01T00:00:00+01:00', '2027-05-14T00:00:00+02:00'] as const

  it.each([
    ['date-only end, last day 10:00', ...dateOnlyEnd, '2027-05-14T10:00:00+02:00', false],
    ['date-only end, last day 23:59', ...dateOnlyEnd, '2027-05-14T23:59:00+02:00', false],
    ['date-only end, next day 00:01', ...dateOnlyEnd, '2027-05-15T00:01:00+02:00', true],
    ['date-only end, day before', ...dateOnlyEnd, '2027-05-13T12:00:00+02:00', false],
    [
      'end with a time, a minute after',
      null,
      '2027-05-14T11:00:00+02:00',
      '2027-05-14T11:01:00+02:00',
      true,
    ],
    [
      'end with a time, a minute before',
      null,
      '2027-05-14T11:00:00+02:00',
      '2027-05-14T10:59:00+02:00',
      false,
    ],
    ['no end, same day', '2027-05-14T08:00:00+02:00', null, '2027-05-14T22:00:00+02:00', false],
    ['no end, next day', '2027-05-14T08:00:00+02:00', null, '2027-05-15T00:01:00+02:00', true],
  ])('%s: helper and query agree', (_, startDate, endDate, at, past) => {
    const now = new Date(at)
    const doc = { startDate, endDate }
    expect(isPastEvent(startDate, endDate, now)).toBe(past)
    expect(matches(eventsWhere('past', now), doc)).toBe(past)
    expect(matches(eventsWhere('upcoming', now), doc)).toBe(!past)
  })
})

describe('homepage events', () => {
  function fakeFind(picked: { id: number }[]) {
    const queries: { limit: number; sort?: string; where: Where }[] = []
    const find = async (query: (typeof queries)[number]) => {
      queries.push(query)
      return query.sort ? [{ id: 99 }] : picked
    }
    return { find, queries }
  }

  it('shows the upcoming picked events in the picked order', async () => {
    const { find, queries } = fakeFind([{ id: 1 }, { id: 3 }])
    expect(await pickHomepageEvents({ find, ids: [3, 2, 1], limit: 3, now })).toEqual([
      { id: 3 },
      { id: 1 },
    ])
    expect(queries).toHaveLength(1)
    expect(queries[0].where).toEqual({
      and: [{ id: { in: [3, 2, 1] } }, eventsWhere('upcoming', now)],
    })
  })

  it('falls back to the automatic list when no picked event is left', async () => {
    const { find, queries } = fakeFind([])
    expect(await pickHomepageEvents({ find, ids: [1, 2], limit: 3, now })).toEqual([{ id: 99 }])
    expect(queries[1]).toEqual({ limit: 3, sort: 'startDate', where: eventsWhere('upcoming', now) })
  })
})
