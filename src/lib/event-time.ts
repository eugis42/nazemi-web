import type { Where } from 'payload'

/**
 * One rule for past and upcoming events: an event is over once its end has
 * passed. Without an end it lasts until the end of its start day in Prague.
 */

const PRAGUE_OFFSET = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Prague',
  timeZoneName: 'longOffset',
})
const PRAGUE_DAY = new Intl.DateTimeFormat('en-CA', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'Europe/Prague',
  year: 'numeric',
})

/** Midnight that started the current day in Prague. */
export function pragueDayStart(now = new Date()): Date {
  const utcMidnight = new Date(`${PRAGUE_DAY.format(now)}T00:00:00Z`)
  // "GMT+01:00" → "+01:00". Prague changes clocks after midnight, never across it.
  const offset = PRAGUE_OFFSET.formatToParts(utcMidnight)
    .find((part) => part.type === 'timeZoneName')!
    .value.slice(3)
  return new Date(`${PRAGUE_DAY.format(now)}T00:00:00${offset}`)
}

export function isPastEvent(
  startDate?: string | null,
  endDate?: string | null,
  now = new Date(),
): boolean {
  if (endDate) return new Date(endDate).getTime() < now.getTime()
  if (!startDate) return false
  return new Date(startDate).getTime() < pragueDayStart(now).getTime()
}

/** The same rule as a `kalendar` query. */
export function eventsWhere(when: 'past' | 'upcoming', now = new Date()): Where {
  const operator = when === 'past' ? 'less_than' : 'greater_than_equal'
  return {
    or: [
      { endDate: { [operator]: now.toISOString() } },
      {
        and: [
          { endDate: { exists: false } },
          { startDate: { [operator]: pragueDayStart(now).toISOString() } },
        ],
      },
    ],
  }
}

/**
 * Homepage events: the hand-picked ones that are not over, in the picked order.
 * None left (or nothing picked) → the automatic list of upcoming events.
 */
export async function pickHomepageEvents<T extends { id: number | string }>({
  find,
  ids,
  limit,
  now = new Date(),
}: {
  find: (query: { limit: number; sort?: string; where: Where }) => Promise<T[]>
  ids: (number | string)[]
  limit: number
  now?: Date
}): Promise<T[]> {
  const upcoming = eventsWhere('upcoming', now)
  if (ids.length) {
    const docs = await find({ limit: ids.length, where: { and: [{ id: { in: ids } }, upcoming] } })
    const byId = new Map(docs.map((doc) => [String(doc.id), doc]))
    const picked = ids.map((id) => byId.get(String(id))).filter((doc): doc is T => Boolean(doc))
    if (picked.length) return picked.slice(0, 6)
  }
  return find({ limit, sort: 'startDate', where: upcoming })
}
