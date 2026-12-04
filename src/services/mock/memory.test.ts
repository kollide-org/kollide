import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { rollDevelopsAt } from '@/domain/memories'

import { isServiceError } from '../errors'

import { mockDevTools } from './auth'
import { getDb, useMemoryDb } from './db'
import { mockServices } from './index'
import { setMockDelay } from './runtime'
import { buildSeed } from './seed/build'

const { memoryService } = mockServices
const START = new Date('2026-11-13T10:00:00.000Z')

async function rejection(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return isServiceError(error) ? error.code : `unexpected: ${String(error)}`
  }
  return 'resolved'
}

const checkedIn = (userId: string) => new Set(getDb().checkIns.filter((checkIn) => checkIn.userId === userId).map((checkIn) => checkIn.eventId))
const haveMet = (a: string, b: string) => [...checkedIn(a)].some((eventId) => checkedIn(b).has(eventId))
const connected = (a: string, b: string) => getDb().connections.some((c) => c.userIds.includes(a) && c.userIds.includes(b))

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START)
  setMockDelay(0)
  useMemoryDb(buildSeed(START))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('memories', () => {
  it('shows someone you have never met only the card, and says how many Evenings are waiting', async () => {
    await mockDevTools.signInAs('member')
    const stranger = [...new Set(getDb().evenings.map((record) => record.userId))].find(
      (userId) => userId !== 'u02' && !haveMet('u02', userId) && !connected('u02', userId) && !getDb().settings[userId]?.privacy.openBook,
    )
    expect(stranger).toBeDefined()
    const memories = await memoryService.getProfileMemories(stranger!)
    expect(memories.access).toBe('card')
    expect(memories.evenings).toHaveLength(0)
    expect(memories.chapters).toHaveLength(0)
    expect(memories.hiddenEvenings).toBeGreaterThan(0)
  })

  it('blurs anyone who hasn’t said yes, and doesn’t say who they are', async () => {
    await mockDevTools.signInAs('member')
    const mine = await memoryService.getProfileMemories('u02')
    const faces = mine.evenings.flatMap((evening) => evening.photos.flatMap((photo) => photo.faces))
    const hidden = faces.filter((face) => !face.clear)
    expect(hidden.length).toBeGreaterThan(0)
    for (const face of hidden) {
      expect(face.firstName).toBe('')
      expect(getDb().users.some((user) => user.id === face.userId)).toBe(false)
    }
    // Your own face is always clear on your own profile.
    expect(faces.filter((face) => face.userId === 'u02').every((face) => face.clear)).toBe(true)
  })

  it('lets only people who were there open a roll', async () => {
    await mockDevTools.signInAs('member')
    const elsewhere = getDb().events.find((event) => event.id.startsWith('ev-past-') && !checkedIn('u02').has(event.id) && event.hostId !== 'u02')!
    expect(await rejection(memoryService.getRoll(elsewhere.id))).toBe('forbidden')
  })

  it('asks once per roll, and a yes makes the face clear', async () => {
    await mockDevTools.signInAs('member')
    const roll = await memoryService.getRoll('ev-past-01')
    expect(roll.askingYou.length).toBeGreaterThan(0)
    await memoryService.answerTags(
      'ev-past-01',
      roll.askingYou.map((photo) => ({ photoId: photo.id, answer: 'yes' })),
    )
    expect((await memoryService.getRoll('ev-past-01')).askingYou).toHaveLength(0)
    const asked = getDb().notifications.filter((item) => item.userId === 'u02' && item.kind === 'photo_consent')
    expect(asked.every((item) => item.read)).toBe(true)
  })

  it('keeps other people’s photos hidden until the roll develops the next morning', async () => {
    // Arjun hosts the quiz night that is on now. Three guests are checked in.
    await mockDevTools.signInAs('host')
    const event = getDb().events.find((candidate) => candidate.id === 'ev-quiz-night')!
    const guest = getDb().checkIns.find((checkIn) => checkIn.eventId === event.id)!.userId
    const [added] = await memoryService.addRollPhotos(event.id, [{ url: 'data:image/png;base64,AA', alt: '', tags: [{ userId: guest, x: 40, y: 40 }] }])
    expect(added.tags[0].consent).toBe('pending')
    expect(getDb().notifications.some((item) => item.userId === guest && item.kind === 'photo_consent')).toBe(true)

    getDb().sessionUserId = guest
    const before = await memoryService.getRoll(event.id)
    expect(before.developed).toBe(false)
    expect(before.photos).toHaveLength(0)
    expect(before.photoCount).toBe(1)
    expect(before.askingYou).toHaveLength(0)

    vi.setSystemTime(rollDevelopsAt(event.endsAt))
    const after = await memoryService.getRoll(event.id)
    expect(after.developed).toBe(true)
    expect(after.photos.map((photo) => photo.id)).toEqual([added.id])
    expect(after.askingYou).toHaveLength(1)
  })

  it('refuses to tag someone who wasn’t there', async () => {
    await mockDevTools.signInAs('host')
    const outsider = getDb().users.find((user) => !getDb().checkIns.some((c) => c.userId === user.id && c.eventId === 'ev-quiz-night') && user.id !== 'u03')!
    expect(
      await rejection(memoryService.addRollPhotos('ev-quiz-night', [{ url: 'data:,', alt: '', tags: [{ userId: outsider.id, x: 1, y: 1 }] }])),
    ).toBe('validation')
  })

  it('makes an Evening only from that event’s developed roll', async () => {
    await mockDevTools.signInAs('member')
    const roll = await memoryService.getRoll('ev-past-02')
    const other = await memoryService.getRoll('ev-past-01')
    expect(await rejection(memoryService.saveEvening({ eventId: 'ev-past-02', photoIds: [other.photos[0].id], audience: 'profile' }))).toBe('validation')
    const saved = await memoryService.saveEvening({
      eventId: 'ev-past-02',
      photoIds: roll.photos.slice(0, 2).map((photo) => photo.id),
      caption: '  A good walk.  ',
      audience: 'only_there',
    })
    expect(saved.caption).toBe('A good walk.')
    expect(getDb().evenings.filter((record) => record.userId === 'u02' && record.eventId === 'ev-past-02')).toHaveLength(1)
  })

  it('gives a host a visit pass to the Evenings of someone who has asked to join', async () => {
    await mockDevTools.signInAs('host')
    const db = getDb()
    const requester = db.bookings.find((booking) => {
      const event = db.events.find((candidate) => candidate.id === booking.eventId)
      return (
        booking.status === 'requested' &&
        event?.hostId === 'u03' &&
        new Date(event.endsAt) > START &&
        db.evenings.some((record) => record.userId === booking.userId) &&
        !haveMet('u03', booking.userId) &&
        !connected('u03', booking.userId) &&
        !db.settings[booking.userId]?.privacy.womenSeeMore
      )
    })
    expect(requester).toBeDefined()
    const memories = await memoryService.getProfileMemories(requester!.userId)
    expect(memories.access).toBe('visit_pass')
    expect(memories.visitPass).not.toBeNull()
    expect(memories.chapters).toHaveLength(0)
  })

  it('lets you preview your own profile as someone else, and nobody else’s', async () => {
    await mockDevTools.signInAs('member')
    expect((await memoryService.getProfileMemories('u02', { previewAs: 'card' })).evenings).toHaveLength(0)
    const met = await memoryService.getProfileMemories('u02', { previewAs: 'met' })
    expect(met.chapters.some((chapter) => chapter.kind === 'people')).toBe(false)
    expect(await rejection(memoryService.getProfileMemories('u28', { previewAs: 'met' }))).toBe('validation')
  })
})
