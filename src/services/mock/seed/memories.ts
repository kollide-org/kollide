import { isRollDeveloped, rollDevelopsAt } from '@/domain/memories'

import type { EveningRecord, ID, RollPhoto, Settings, TagConsent } from '../../types'
import { DEFAULT_SETTINGS } from '../../types'
import type { Db } from '../db'

import { rollPhotoUrl } from './assets'
import { createRandom } from './random'
import { ROLL_SHOTS } from './rolls'

const HOUR = 3_600_000

/** Ananya's photos from the quiz night and the sketch evening still need her answer, so she sees the consent step. */
const ASK_ANANYA = new Set(['ev-past-01', 'ev-sketch-and-chai'])
/** She hasn't made an Evening from yesterday's roll yet, so her profile nudges her to. */
const ANANYA_SKIPS = new Set(['ev-sketch-and-chai'])
/** People whose profiles should always have Evenings, because the demo visits them. */
const ALWAYS_POSTS = new Set(['u02', 'u06', 'u10', 'u17', 'u18', 'u24', 'u26', 'u28'])

const CAPTIONS: Record<string, string[]> = {
  'ev-past-01': ['We came fourth. We were robbed.', 'Who knew I knew so much about 90s cricket.', 'Team Filter Kaapi forever.'],
  'ev-past-02': ['The rain tree was worth waking up for.', 'Best coffee I’ve had at 7 am.', 'Walked eight kilometres, talked the whole way.'],
  'ev-past-03': ['Still thinking about that kozhambu.', 'A table of strangers by the end of the rasam.', 'Ate with my hands, made three friends.'],
  'ev-past-04': ['Pocketed the queen once. Peaked.', 'Chai in glasses, carrom till late.', 'I have a new nemesis and her name is on this roll.'],
  'ev-past-05': ['Cried at the film, laughed at the popcorn.', 'Terrace, blanket, good people.', 'Ten of us, one bedsheet screen.'],
  'ev-past-06': ['Lost every game. Came back the next week.', 'Doubles with strangers, the best way to start a Sunday.'],
  'ev-past-07': ['Ate my body weight in holige.', 'VV Puram at night is a whole other city.', 'Five stalls, one very full stomach.'],
  'ev-past-08': ['Eleven hours, four games, zero regrets.', 'Catan ruins friendships. This one survived.'],
  'ev-past-09': ['The rain came in, nobody left.', 'Brought akki roti, left with three recipes.', 'Monsoon, music and too much food.'],
  'ev-past-10': ['Worth the 5 am alarm. Just about.', 'Sunrise, mist, and coffee on the bund.'],
  'ev-sketch-and-chai': ['I drew a stranger and she drew a potato. Fair.', 'Chai, samosas and very bad portraits.'],
}

/**
 * Seeds the Shared Rolls and Evenings for past events. It uses its own random
 * source, so adding it changed nothing else in the seed.
 */
export function seedMemories(db: Db, now: Date): void {
  const random = createRandom(20261203)
  const iso = (time: number) => new Date(time).toISOString()
  const guestsAt = (eventId: ID) => [...new Set(db.checkIns.filter((checkIn) => checkIn.eventId === eventId).map((checkIn) => checkIn.userId))]
  let counter = 0
  const id = (prefix: string) => `${prefix}-${String(++counter).padStart(3, '0')}`

  const consentFor = (userId: ID, eventId: ID): TagConsent => {
    if (userId === 'u02') return ASK_ANANYA.has(eventId) ? 'pending' : 'yes'
    const roll = random.next()
    return roll < 0.68 ? 'yes' : roll < 0.9 ? 'pending' : 'no'
  }

  for (const [eventId, shots] of Object.entries(ROLL_SHOTS)) {
    const event = db.events.find((candidate) => candidate.id === eventId)
    const guests = guestsAt(eventId)
    if (!event || guests.length < 2) continue
    const end = new Date(event.endsAt).getTime()
    const latest = now.getTime() - HOUR

    const photos: RollPhoto[] = shots.map((shot, index) => {
      // Whoever took the photo isn't in it.
      const uploaderId = random.pick(guests)
      const others = guests.filter((guest) => guest !== uploaderId)
      let inShot = random.sample(others, shot.figures.length)
      // Ananya is in most photos from evenings she went to, so her profile and her consent step have something to show.
      if (others.includes('u02') && shot.figures.length > 0 && !inShot.includes('u02') && random.chance(0.75)) {
        inShot = ['u02', ...inShot.slice(0, -1)]
      }
      return {
        id: id(`rp-${eventId.replace('ev-', '')}`),
        eventId,
        uploaderId,
        url: rollPhotoUrl(eventId, index),
        alt: shot.alt,
        tags: inShot.map((userId, position) => {
          const [x, y, r] = shot.figures[position]
          return { userId, x, y, r, consent: consentFor(userId, eventId) }
        }),
        uploadedAt: iso(Math.min(end + random.int(1, 14) * HOUR, latest)),
      }
    })
    db.rollPhotos.push(...photos)

    // Evenings can only be made once a roll has developed.
    if (!isRollDeveloped(event.endsAt, now)) continue
    const developed = rollDevelopsAt(event.endsAt).getTime()
    for (const userId of guests) {
      if (userId === 'u02' && ANANYA_SKIPS.has(eventId)) continue
      if (!ALWAYS_POSTS.has(userId) && !random.chance(0.45)) continue
      const withMe = photos.filter((photo) => photo.tags.some((tag) => tag.userId === userId))
      const scenery = photos.filter((photo) => photo.tags.length === 0)
      const others = photos.filter((photo) => !withMe.includes(photo) && !scenery.includes(photo))
      // People first, so the cover of an Evening is a moment rather than a table.
      const chosen = [...random.sample(withMe, 2), ...random.sample(others, random.int(withMe.length ? 0 : 1, 2)), ...random.sample(scenery, 1)]
      if (chosen.length === 0) continue
      const record: EveningRecord = {
        id: id('evn'),
        userId,
        eventId,
        photoIds: chosen.map((photo) => photo.id),
        caption: random.chance(0.8) ? random.pick(CAPTIONS[eventId] ?? ['A good one.']) : null,
        audience: random.chance(0.15) ? 'only_there' : 'profile',
        createdAt: iso(Math.min(developed + random.int(1, 30) * HOUR, now.getTime() - HOUR)),
      }
      db.evenings.push(record)
    }
  }

  // Ishaan shows everything to everyone. Shreya only shows more than her card to women.
  const withPrivacy = (userId: ID, privacy: Partial<Settings['privacy']>) => {
    db.settings[userId] = {
      privacy: { ...DEFAULT_SETTINGS.privacy, ...db.settings[userId]?.privacy, ...privacy },
      notifications: db.settings[userId]?.notifications ?? structuredClone(DEFAULT_SETTINGS.notifications),
    }
  }
  withPrivacy('u18', { openBook: true })
  withPrivacy('u28', { womenSeeMore: true })

  // Ananya is asked about the quiz night photos.
  const quiz = db.events.find((event) => event.id === 'ev-past-01')
  if (quiz && db.rollPhotos.some((photo) => photo.eventId === quiz.id && photo.tags.some((tag) => tag.userId === 'u02'))) {
    db.notifications.push({
      id: id('nt-roll'),
      userId: 'u02',
      kind: 'photo_consent',
      title: `You’re in photos from ${quiz.title}`,
      body: 'Your face stays blurred on other people’s profiles until you say yes.',
      href: `/app/rolls/${quiz.id}`,
      read: false,
      createdAt: iso(now.getTime() - 26 * HOUR),
    })
  }
}
