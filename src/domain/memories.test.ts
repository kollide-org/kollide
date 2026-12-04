import { describe, expect, it } from 'vitest'

import { accessShows, buildChapters, faceIsClear, isRollDeveloped, profileAccess, rollDevelopsAt, seasonOf, type AccessFacts } from './memories'

const facts = (overrides: Partial<AccessFacts> = {}): AccessFacts => ({
  isSelf: false,
  isConnection: false,
  haveMet: false,
  hasVisitPass: false,
  openBook: false,
  womenSeeMore: false,
  viewerIsWoman: true,
  ...overrides,
})

describe('the Shared Roll', () => {
  it('develops at 9 am Bengaluru time the morning after an evening event', () => {
    // Ends 10 pm in Bengaluru (16:30 UTC).
    expect(rollDevelopsAt('2026-11-27T16:30:00.000Z').toISOString()).toBe('2026-11-28T03:30:00.000Z')
  })

  it('waits at least six hours, so a very late night develops the morning after', () => {
    // Ends 4 am in Bengaluru (22:30 UTC the day before): 9 am that day is only five hours away.
    expect(rollDevelopsAt('2026-11-27T22:30:00.000Z').toISOString()).toBe('2026-11-29T03:30:00.000Z')
  })

  it('develops the next morning even for an early event', () => {
    // Ends 7:30 am in Bengaluru. Six hours later is past 9 am, so it develops the following morning.
    expect(rollDevelopsAt('2026-11-27T02:00:00.000Z').toISOString()).toBe('2026-11-28T03:30:00.000Z')
    expect(isRollDeveloped('2026-11-27T16:30:00.000Z', new Date('2026-11-28T03:29:00.000Z'))).toBe(false)
    expect(isRollDeveloped('2026-11-27T16:30:00.000Z', new Date('2026-11-28T03:30:00.000Z'))).toBe(true)
  })
})

describe('consent', () => {
  it('shows a face only after a yes, and always shows the profile owner', () => {
    expect(faceIsClear({ userId: 'a', consent: 'yes' }, 'owner')).toBe(true)
    expect(faceIsClear({ userId: 'a', consent: 'pending' }, 'owner')).toBe(false)
    expect(faceIsClear({ userId: 'a', consent: 'no' }, 'owner')).toBe(false)
    expect(faceIsClear({ userId: 'owner', consent: 'pending' }, 'owner')).toBe(true)
  })
})

describe('who sees what', () => {
  it('shows a stranger only the card, because there are no followers', () => {
    expect(profileAccess(facts())).toEqual({ access: 'card', lockedReason: 'never_met' })
    expect(accessShows('card').evenings).toBe(false)
  })

  it('opens Evenings to people you have met, and chapters about people only to connections', () => {
    expect(profileAccess(facts({ haveMet: true })).access).toBe('met')
    expect(accessShows('met')).toEqual({ evenings: true, chapters: true, peopleChapters: false })
    expect(profileAccess(facts({ haveMet: true, isConnection: true })).access).toBe('connection')
    expect(accessShows('connection').peopleChapters).toBe(true)
  })

  it('gives a host a visit pass to Evenings, but not chapters', () => {
    expect(profileAccess(facts({ hasVisitPass: true })).access).toBe('visit_pass')
    expect(accessShows('visit_pass')).toEqual({ evenings: true, chapters: false, peopleChapters: false })
  })

  it('keeps everyone but women and connections to the card when women see more', () => {
    const on = { womenSeeMore: true, haveMet: true, openBook: true }
    expect(profileAccess(facts({ ...on, viewerIsWoman: false }))).toEqual({ access: 'card', lockedReason: 'women_see_more' })
    expect(profileAccess(facts({ ...on, viewerIsWoman: true })).access).toBe('open_book')
    expect(profileAccess(facts({ ...on, viewerIsWoman: false, isConnection: true })).access).toBe('connection')
  })
})

describe('chapters', () => {
  const evening = (id: string, area: string, category: 'games' | 'arts', startsAt: string, guestIds: string[] = []) => ({
    id,
    area,
    category,
    startsAt,
    coverUrl: `/${id}.svg`,
    guestIds,
  })

  it('forms by itself once two Evenings share a neighbourhood, kind or season', () => {
    const chapters = buildChapters(
      [
        evening('a', 'Indiranagar', 'games', '2026-11-27T13:00:00.000Z'),
        evening('b', 'Indiranagar', 'arts', '2026-11-20T13:00:00.000Z'),
        evening('c', 'Jayanagar', 'games', '2026-07-10T13:00:00.000Z'),
      ],
      { connections: [], includePeople: true },
    )
    expect(chapters.map((chapter) => chapter.title)).toEqual(['Indiranagar nights', 'Board game era', 'After the rains, 2026'])
    expect(chapters[0].coverUrl).toBe('/a.svg')
  })

  it('makes a chapter about a person only for a connection, and only when allowed', () => {
    const evenings = [
      evening('a', 'Indiranagar', 'games', '2026-11-27T13:00:00.000Z', ['riya']),
      evening('b', 'Jayanagar', 'arts', '2026-06-20T13:00:00.000Z', ['riya']),
    ]
    const riya = { userId: 'riya', firstName: 'Riya', photoUrl: null, verified: true }
    expect(buildChapters(evenings, { connections: [riya], includePeople: true })[0].title).toBe('Nights with Riya')
    expect(buildChapters(evenings, { connections: [riya], includePeople: false })).toHaveLength(0)
    expect(buildChapters(evenings, { connections: [], includePeople: true })).toHaveLength(0)
  })

  it('names Bengaluru seasons, with December in the winter that runs into the new year', () => {
    expect(seasonOf('2026-12-20T13:00:00.000Z').title).toBe('Winter 2026–27')
    expect(seasonOf('2027-01-20T13:00:00.000Z').title).toBe('Winter 2026–27')
    expect(seasonOf('2026-07-20T13:00:00.000Z').title).toBe('Monsoon 2026')
  })
})
