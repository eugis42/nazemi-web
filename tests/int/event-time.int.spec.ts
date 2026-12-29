import type { Where } from 'payload'
import { describe, expect, it } from 'vitest'

import { eventsWhere, isPastEvent, pickHomepageEvents, pragueDayStart } from '@/lib/event-time'

const now = new Date('2026-09-03T12:00:00+02:00')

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

  it('queries with the same rule', () => {
    expect(eventsWhere('past', now)).toEqual({
      or: [
        { endDate: { less_than: now.toISOString() } },
        {
          and: [
            { endDate: { exists: false } },
            { startDate: { less_than: '2026-09-02T22:00:00.000Z' } },
          ],
        },
      ],
    })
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
