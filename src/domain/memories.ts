import { dayPart, type DayPart } from '@/lib/day-part'
import type {
  Chapter,
  EventCategory,
  ID,
  LockedReason,
  PersonPreview,
  PhotoTag,
  ProfileAccess,
  TagConsent,
} from '@/services/types'

import { bengaluruClock, fromBengaluru, HOUR_MS } from './time'

/* ------------------------------------------------------------------ */
/* The Shared Roll                                                     */
/* ------------------------------------------------------------------ */

/** A roll develops at this hour, Bengaluru time, the morning after. */
export const DEVELOP_HOUR = 9
/** It never develops sooner than this after the event ends, so a late night still gets its sleep. */
const MIN_HOURS_TO_DEVELOP = 6

/** The morning after: 9 am in Bengaluru, at least six hours after the event ends. */
export function rollDevelopsAt(endsAt: string | Date): Date {
  const end = new Date(endsAt)
  const earliest = new Date(end.getTime() + MIN_HOURS_TO_DEVELOP * HOUR_MS)
  const day = bengaluruClock(earliest)
  const sameDay = fromBengaluru(day.year, day.month, day.day, DEVELOP_HOUR)
  return sameDay.getTime() >= earliest.getTime() ? sameDay : fromBengaluru(day.year, day.month, day.day + 1, DEVELOP_HOUR)
}

export function isRollDeveloped(endsAt: string | Date, now: Date): boolean {
  return rollDevelopsAt(endsAt).getTime() <= now.getTime()
}

/* ------------------------------------------------------------------ */
/* Consent                                                             */
/* ------------------------------------------------------------------ */

/**
 * Outside the roll, a face is clear only once its person has said yes.
 * The owner of the profile is always shown clearly in their own photos:
 * posting them is their yes.
 */
export function faceIsClear(tag: Pick<PhotoTag, 'userId' | 'consent'>, profileOwnerId: ID): boolean {
  return tag.userId === profileOwnerId || tag.consent === 'yes'
}

/** "Yes" and "no" are final answers. Only a pending tag is asked about. */
export function isAwaitingAnswer(consent: TagConsent): boolean {
  return consent === 'pending'
}

/* ------------------------------------------------------------------ */
/* Who sees what                                                       */
/* ------------------------------------------------------------------ */

export interface AccessFacts {
  isSelf: boolean
  isConnection: boolean
  /** Both were checked in at the same event. */
  haveMet: boolean
  /** The viewer hosts an event this person has an open request or place for, and it hasn't ended. */
  hasVisitPass: boolean
  openBook: boolean
  womenSeeMore: boolean
  viewerIsWoman: boolean
}

/**
 * The layers, from most to least: yourself, a connection, then (if the member
 * has asked that only women see more) everyone else who isn't a woman sees the
 * card, then open book, people you've met, a host's visit pass, and the card.
 */
export function profileAccess(facts: AccessFacts): { access: ProfileAccess; lockedReason: LockedReason | null } {
  if (facts.isSelf) return { access: 'self', lockedReason: null }
  if (facts.isConnection) return { access: 'connection', lockedReason: null }
  if (facts.womenSeeMore && !facts.viewerIsWoman) return { access: 'card', lockedReason: 'women_see_more' }
  if (facts.openBook) return { access: 'open_book', lockedReason: null }
  if (facts.haveMet) return { access: 'met', lockedReason: null }
  if (facts.hasVisitPass) return { access: 'visit_pass', lockedReason: null }
  return { access: 'card', lockedReason: 'never_met' }
}

/** What each layer shows beyond the card. */
export function accessShows(access: ProfileAccess): { evenings: boolean; chapters: boolean; peopleChapters: boolean } {
  switch (access) {
    case 'card':
      return { evenings: false, chapters: false, peopleChapters: false }
    case 'visit_pass':
      return { evenings: true, chapters: false, peopleChapters: false }
    case 'met':
      return { evenings: true, chapters: true, peopleChapters: false }
    case 'connection':
    case 'open_book':
    case 'self':
      return { evenings: true, chapters: true, peopleChapters: true }
  }
}

/* ------------------------------------------------------------------ */
/* Chapters                                                            */
/* ------------------------------------------------------------------ */

/** A chapter needs at least this many Evenings, so it reads as a pattern rather than a one-off. */
export const MIN_CHAPTER_EVENINGS = 2

export interface ChapterEvening {
  id: ID
  area: string
  category: EventCategory
  startsAt: string
  coverUrl: string | null
  /** Others who were checked in at the same event. */
  guestIds: ID[]
}

const KIND_TITLES: Record<EventCategory, string> = {
  house_party: 'House parties',
  games: 'Board game era',
  food_drink: 'Long tables',
  music: 'Live music',
  outdoors: 'Early and outdoors',
  arts: 'Making things',
  wellness: 'Moving together',
  nightlife: 'Late nights',
}

/** Bengaluru's seasons, named the way people here talk about them. */
export function seasonOf(iso: string): { key: string; title: string } {
  const { year, month } = bengaluruClock(new Date(iso))
  if (month >= 5 && month <= 8) return { key: `monsoon-${year}`, title: `Monsoon ${year}` }
  if (month >= 9 && month <= 10) return { key: `after-rains-${year}`, title: `After the rains, ${year}` }
  if (month >= 2 && month <= 4) return { key: `summer-${year}`, title: `Summer ${year}` }
  // December belongs to the winter that runs into the next year.
  const start = month === 11 ? year : year - 1
  return { key: `winter-${start}`, title: `Winter ${start}–${String(start + 1).slice(2)}` }
}

function lightWord(evenings: ChapterEvening[]): string {
  const parts = evenings.map((evening) => dayPart(bengaluruHourOf(evening.startsAt)))
  const late = parts.filter((part) => part === 'dusk' || part === 'night' || part === 'golden').length
  const early = parts.filter((part) => part === 'dawn').length
  if (late * 2 >= parts.length) return 'nights'
  if (early * 2 >= parts.length) return 'mornings'
  return 'days'
}

export function bengaluruHourOf(iso: string): number {
  const shifted = new Date(new Date(iso).getTime() + 5.5 * HOUR_MS)
  return shifted.getUTCHours()
}

export function dayPartOf(iso: string): DayPart {
  return dayPart(bengaluruHourOf(iso))
}

const count = (n: number) => `${n} evening${n === 1 ? '' : 's'}`

/** Newest first, so a chapter's cover is its latest Evening. */
function newestFirst(evenings: ChapterEvening[]): ChapterEvening[] {
  return [...evenings].sort((a, b) => b.startsAt.localeCompare(a.startsAt))
}

function groupBy<K extends string>(evenings: ChapterEvening[], key: (evening: ChapterEvening) => K): Map<K, ChapterEvening[]> {
  const groups = new Map<K, ChapterEvening[]>()
  for (const evening of evenings) {
    const k = key(evening)
    groups.set(k, [...(groups.get(k) ?? []), evening])
  }
  return groups
}

/**
 * Chapters group themselves: by neighbourhood, by kind of evening, by
 * season, and by people. A chapter about a person appears only when the two
 * of you are connected, and only for viewers who may see it.
 */
export function buildChapters(
  evenings: ChapterEvening[],
  options: { connections: PersonPreview[]; includePeople: boolean },
): Chapter[] {
  const chapters: Chapter[] = []
  const make = (kind: Chapter['kind'], id: string, title: string, group: ChapterEvening[], extra: Partial<Chapter> = {}): Chapter => {
    const sorted = newestFirst(group)
    return {
      id: `${kind}:${id}`,
      kind,
      title,
      subtitle: count(sorted.length),
      eveningIds: sorted.map((evening) => evening.id),
      coverUrl: sorted.find((evening) => evening.coverUrl)?.coverUrl ?? null,
      area: null,
      person: null,
      ...extra,
    }
  }

  for (const [area, group] of groupBy(evenings, (evening) => evening.area)) {
    if (group.length >= MIN_CHAPTER_EVENINGS) chapters.push(make('neighbourhood', area, `${area} ${lightWord(group)}`, group, { area }))
  }
  for (const [category, group] of groupBy(evenings, (evening) => evening.category)) {
    if (group.length >= MIN_CHAPTER_EVENINGS) chapters.push(make('kind', category, KIND_TITLES[category], group))
  }
  for (const [key, group] of groupBy(evenings, (evening) => seasonOf(evening.startsAt).key)) {
    if (group.length >= MIN_CHAPTER_EVENINGS) chapters.push(make('season', key, seasonOf(group[0].startsAt).title, group))
  }
  if (options.includePeople) {
    for (const person of options.connections) {
      const together = evenings.filter((evening) => evening.guestIds.includes(person.userId))
      if (together.length >= MIN_CHAPTER_EVENINGS) {
        chapters.push(make('people', person.userId, `Nights with ${person.firstName}`, together, { person }))
      }
    }
  }

  // People first, because they matter most; then the biggest chapters.
  const order: Record<Chapter['kind'], number> = { people: 0, neighbourhood: 1, kind: 2, season: 3 }
  return chapters.sort((a, b) => order[a.kind] - order[b.kind] || b.eveningIds.length - a.eveningIds.length || a.title.localeCompare(b.title))
}
