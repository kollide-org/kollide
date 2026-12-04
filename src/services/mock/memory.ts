import {
  accessShows,
  buildChapters,
  dayPartOf,
  faceIsClear,
  isRollDeveloped,
  profileAccess,
  rollDevelopsAt,
  type ChapterEvening,
} from '@/domain/memories'

import { ServiceError } from '../errors'
import type { MemoryService } from '../interfaces'
import {
  DEFAULT_FACE_RADIUS,
  MAX_CAPTION_LENGTH,
  MAX_EVENING_PHOTOS,
  type BookingStatus,
  type Evening,
  type EveningRecord,
  type ID,
  type PersonPreview,
  type ProfileMemories,
  type RollPhoto,
  type RollPhotoView,
  type ShownPhoto,
  type TrustStrip,
} from '../types'

import { getDb, saveDb, type Db, type EventRecord } from './db'
import { notify } from './notify'
import { copy, invalid, latency, newId, notFound, now, nowIso, requireActiveMember, requireUser } from './runtime'
import { personPreview, reputationOf, revealedReviewsAbout } from './views'
import { settingsOf } from './settings'

/** A request or a place that is still open, so the host may look at the guest's Evenings. */
const OPEN_BOOKING: BookingStatus[] = ['requested', 'waitlisted', 'approved', 'confirmed', 'paid', 'pending_payment']
const MAX_PHOTOS_PER_UPLOAD = 12

function eventById(db: Db, eventId: ID): EventRecord {
  const event = db.events.find((candidate) => candidate.id === eventId)
  if (!event) throw notFound('event')
  return event
}

function checkedInIds(db: Db, eventId: ID): ID[] {
  return [...new Set(db.checkIns.filter((checkIn) => checkIn.eventId === eventId).map((checkIn) => checkIn.userId))]
}

function wasCheckedIn(db: Db, userId: ID, eventId: ID): boolean {
  return db.checkIns.some((checkIn) => checkIn.userId === userId && checkIn.eventId === eventId)
}

/** Checked in, or the host. These are the people a roll belongs to. */
function wasThere(db: Db, userId: ID, event: EventRecord): boolean {
  return event.hostId === userId || wasCheckedIn(db, userId, event.id)
}

function isConnected(db: Db, a: ID, b: ID): boolean {
  return db.connections.some((connection) => connection.userIds.includes(a) && connection.userIds.includes(b))
}

function connectionsOf(db: Db, userId: ID): PersonPreview[] {
  const ids = new Set(
    db.connections.filter((connection) => connection.userIds.includes(userId)).map((connection) => connection.userIds.find((id) => id !== userId)!),
  )
  return [...ids].map((id) => personPreview(db, id))
}

function haveMet(db: Db, a: ID, b: ID): boolean {
  const mine = new Set(db.checkIns.filter((checkIn) => checkIn.userId === a).map((checkIn) => checkIn.eventId))
  return db.checkIns.some((checkIn) => checkIn.userId === b && mine.has(checkIn.eventId))
}

/** The host's pass to a guest's Evenings, while the guest's request or place is open and the event hasn't ended. */
function visitPass(db: Db, ownerId: ID, hostId: ID, at: Date): { eventTitle: string; endsAt: string } | null {
  const events = db.bookings
    .filter((booking) => booking.userId === ownerId && OPEN_BOOKING.includes(booking.status))
    .map((booking) => db.events.find((event) => event.id === booking.eventId))
    .filter((event): event is EventRecord => Boolean(event && event.hostId === hostId && new Date(event.endsAt).getTime() > at.getTime()))
    .sort((a, b) => b.endsAt.localeCompare(a.endsAt))
  return events[0] ? { eventTitle: events[0].title, endsAt: events[0].endsAt } : null
}

export function trustOf(db: Db, userId: ID, at: Date): TrustStrip {
  const reputation = reputationOf(db, userId, at)
  const meetAgain = new Set(revealedReviewsAbout(db, userId, at).filter((review) => review.wantsToMeetAgain).map((review) => review.reviewerId))
  return {
    evenings: reputation.eventsAttended,
    reliability: reputation.reliability,
    hosted: db.events.filter((event) => event.hostId === userId && event.status === 'completed').length,
    meetAgain: meetAgain.size,
  }
}

/**
 * A photo for a profile. Someone who hasn't said yes is blurred, and who they
 * are is left out too, so a blurred face can't be named. Only the person
 * themselves is told it's them.
 */
function shownPhoto(db: Db, photo: RollPhoto, ownerId: ID, viewerId: ID): ShownPhoto {
  return {
    id: photo.id,
    url: photo.url,
    alt: photo.alt,
    faces: photo.tags.map((tag, index) => {
      const clear = faceIsClear(tag, ownerId)
      const named = clear || tag.userId === viewerId
      return {
        userId: named ? tag.userId : `${photo.id}-face-${index + 1}`,
        firstName: named ? personPreview(db, tag.userId).firstName : '',
        x: tag.x,
        y: tag.y,
        r: tag.r,
        clear,
        consent: named ? tag.consent : 'pending',
      }
    }),
  }
}

function eveningView(db: Db, record: EveningRecord, viewerId: ID): Evening {
  const event = eventById(db, record.eventId)
  const photos = record.photoIds
    .map((photoId) => db.rollPhotos.find((photo) => photo.id === photoId))
    .filter((photo): photo is RollPhoto => Boolean(photo))
    .map((photo) => shownPhoto(db, photo, record.userId, viewerId))
  return {
    id: record.id,
    eventId: event.id,
    eventSlug: event.slug,
    title: event.title,
    area: event.area,
    zone: event.zone,
    category: event.category,
    startsAt: event.startsAt,
    dayPart: dayPartOf(event.startsAt),
    checkedIn: true,
    hostFirstName: event.hostId ? personPreview(db, event.hostId).firstName : null,
    caption: record.caption,
    audience: record.audience,
    photos,
    guestCount: checkedInIds(db, event.id).length,
  }
}

function rollPhotoView(db: Db, photo: RollPhoto, viewerId: ID): RollPhotoView {
  return {
    id: photo.id,
    url: photo.url,
    alt: photo.alt,
    uploader: personPreview(db, photo.uploaderId),
    mine: photo.uploaderId === viewerId,
    tags: photo.tags.map((tag) => ({ ...tag, firstName: personPreview(db, tag.userId).firstName })),
    uploadedAt: photo.uploadedAt,
  }
}

function newestEventFirst(db: Db) {
  return (a: EveningRecord, b: EveningRecord) => eventById(db, b.eventId).startsAt.localeCompare(eventById(db, a.eventId).startsAt)
}

function requireRollAccess(db: Db, userId: ID, eventId: ID): EventRecord {
  const event = eventById(db, eventId)
  if (!wasThere(db, userId, event)) throw new ServiceError('forbidden', 'Only people who were there can open this roll.')
  return event
}

export const mockMemoryService: MemoryService = {
  async getProfileMemories(userId, options = {}) {
    await latency()
    const db = getDb()
    const viewer = requireUser(db)
    const at = now()
    const owner = db.profiles.find((profile) => profile.userId === userId)
    if (!owner) throw notFound('profile')
    const { previewAs } = options
    if (previewAs && viewer.id !== userId) throw invalid('You can only preview your own profile.')

    const settings = settingsOf(db, userId).privacy
    const viewerProfile = db.profiles.find((profile) => profile.userId === viewer.id)
    const pass = viewer.id === userId ? null : visitPass(db, userId, viewer.id, at)
    const { access, lockedReason } = previewAs
      ? { access: previewAs, lockedReason: previewAs === 'card' ? ('never_met' as const) : null }
      : profileAccess({
          isSelf: viewer.id === userId,
          isConnection: isConnected(db, viewer.id, userId),
          haveMet: haveMet(db, viewer.id, userId),
          hasVisitPass: Boolean(pass),
          openBook: settings.openBook,
          womenSeeMore: settings.womenSeeMore,
          viewerIsWoman: viewerProfile?.gender === 'woman',
        })
    const shows = accessShows(access)

    const records = db.evenings.filter((record) => record.userId === userId).sort(newestEventFirst(db))
    // "Only people who were there" is kept even from a preview: you were there, but the person you're previewing as might not have been.
    const mayOpen = (record: EveningRecord) =>
      record.audience === 'profile' || access === 'self' || (!previewAs && wasCheckedIn(db, viewer.id, record.eventId))
    const visible = shows.evenings ? records.filter(mayOpen) : []
    const evenings = visible.map((record) => eveningView(db, record, viewer.id))

    const chapterInput: ChapterEvening[] = evenings.map((evening) => ({
      id: evening.id,
      area: evening.area,
      category: evening.category,
      startsAt: evening.startsAt,
      coverUrl: evening.photos[0]?.url ?? null,
      guestIds: checkedInIds(db, evening.eventId).filter((id) => id !== userId),
    }))

    const result: ProfileMemories = {
      userId,
      firstName: owner.firstName,
      access,
      lockedReason,
      visitPass: access === 'visit_pass' ? (pass ?? null) : null,
      trust: trustOf(db, userId, at),
      evenings,
      chapters: shows.chapters
        ? buildChapters(chapterInput, { connections: connectionsOf(db, userId), includePeople: shows.peopleChapters })
        : [],
      hiddenEvenings: records.length - visible.length,
    }
    return copy(result)
  },

  async listMyRolls() {
    await latency(0.7)
    const db = getDb()
    const user = requireUser(db)
    const at = now()
    return copy(
      db.events
        .filter((event) => new Date(event.startsAt).getTime() <= at.getTime() && wasThere(db, user.id, event))
        .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
        .map((event) => {
          const photos = db.rollPhotos.filter((photo) => photo.eventId === event.id)
          const developed = isRollDeveloped(event.endsAt, at)
          return {
            eventId: event.id,
            eventTitle: event.title,
            startsAt: event.startsAt,
            coverUrl: event.coverUrl,
            developsAt: rollDevelopsAt(event.endsAt).toISOString(),
            developed,
            photoCount: photos.length,
            askingYou: developed
              ? photos.filter((photo) => photo.tags.some((tag) => tag.userId === user.id && tag.consent === 'pending')).length
              : 0,
            hasEvening: db.evenings.some((record) => record.userId === user.id && record.eventId === event.id),
          }
        }),
    )
  },

  async getRoll(eventId) {
    await latency()
    const db = getDb()
    const user = requireUser(db)
    const event = requireRollAccess(db, user.id, eventId)
    const at = now()
    const developed = isRollDeveloped(event.endsAt, at)
    const all = db.rollPhotos
      .filter((photo) => photo.eventId === eventId)
      .sort((a, b) => a.uploadedAt.localeCompare(b.uploadedAt))
    const shown = developed ? all : all.filter((photo) => photo.uploaderId === user.id)
    const people = [...new Set([...(event.hostId ? [event.hostId] : []), ...checkedInIds(db, eventId)])].map((id) => personPreview(db, id))

    return copy({
      eventId,
      eventSlug: event.slug,
      eventTitle: event.title,
      area: event.area,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      coverUrl: event.coverUrl,
      developsAt: rollDevelopsAt(event.endsAt).toISOString(),
      developed,
      photoCount: all.length,
      photos: shown.map((photo) => rollPhotoView(db, photo, user.id)),
      people,
      askingYou: developed
        ? all
            .filter((photo) => photo.tags.some((tag) => tag.userId === user.id && tag.consent === 'pending'))
            .map((photo) => rollPhotoView(db, photo, user.id))
        : [],
      myEvening: db.evenings.find((record) => record.userId === user.id && record.eventId === eventId) ?? null,
      canMakeEvening: wasCheckedIn(db, user.id, eventId),
    })
  },

  async addRollPhotos(eventId, photos) {
    await latency(1.2)
    const db = getDb()
    const user = requireActiveMember(db)
    const event = requireRollAccess(db, user.id, eventId)
    if (new Date(event.startsAt).getTime() > now().getTime()) throw invalid('The roll opens when the event starts.')
    if (photos.length === 0) throw invalid('Choose at least one photo.')
    if (photos.length > MAX_PHOTOS_PER_UPLOAD) throw invalid(`Add up to ${MAX_PHOTOS_PER_UPLOAD} photos at a time.`)
    const taggable = new Set([...(event.hostId ? [event.hostId] : []), ...checkedInIds(db, eventId)])
    taggable.delete(user.id)

    const added: RollPhoto[] = photos.map((photo, index) => {
      const tags = photo.tags.filter((tag, position, all) => all.findIndex((other) => other.userId === tag.userId) === position)
      for (const tag of tags) {
        if (!taggable.has(tag.userId)) throw invalid('You can only tag people who were there.')
      }
      return {
        id: newId('rp'),
        eventId,
        uploaderId: user.id,
        url: photo.url,
        alt: photo.alt.trim() || `Photo ${index + 1} from ${event.title}`,
        tags: tags.map((tag) => ({
          userId: tag.userId,
          x: Math.min(100, Math.max(0, tag.x)),
          y: Math.min(100, Math.max(0, tag.y)),
          r: DEFAULT_FACE_RADIUS,
          consent: 'pending' as const,
        })),
        uploadedAt: nowIso(),
      }
    })
    db.rollPhotos.push(...added)

    // One question per roll, however many photos someone is in.
    const href = `/app/rolls/${eventId}`
    const asked = new Set(added.flatMap((photo) => photo.tags.map((tag) => tag.userId)))
    const uploader = personPreview(db, user.id).firstName
    for (const userId of asked) {
      const waiting = db.notifications.some((item) => item.userId === userId && item.kind === 'photo_consent' && item.href === href && !item.read)
      if (!waiting) {
        notify(db, userId, 'photo_consent', `You’re in photos from ${event.title}`, `${uploader} added you. Your face stays blurred on profiles until you say yes.`, href)
      }
    }
    saveDb()
    return copy(added.map((photo) => rollPhotoView(db, photo, user.id)))
  },

  async answerTags(eventId, answers) {
    await latency(0.6)
    const db = getDb()
    const user = requireUser(db)
    requireRollAccess(db, user.id, eventId)
    for (const { photoId, answer } of answers) {
      const photo = db.rollPhotos.find((candidate) => candidate.id === photoId && candidate.eventId === eventId)
      const tag = photo?.tags.find((candidate) => candidate.userId === user.id)
      if (!tag) throw notFound('photo')
      tag.consent = answer
    }
    // Answered, so the reminder can go.
    for (const item of db.notifications) {
      if (item.userId === user.id && item.kind === 'photo_consent' && item.href === `/app/rolls/${eventId}`) item.read = true
    }
    saveDb()
  },

  async saveEvening(input) {
    await latency()
    const db = getDb()
    const user = requireActiveMember(db)
    const event = eventById(db, input.eventId)
    if (!wasCheckedIn(db, user.id, event.id)) throw new ServiceError('forbidden', 'An Evening is for an event you were checked in at.')
    if (!isRollDeveloped(event.endsAt, now())) throw invalid('The roll is still developing. It’s ready the morning after.')
    const photoIds = [...new Set(input.photoIds)]
    if (photoIds.length === 0) throw invalid('Pick at least one photo.')
    if (photoIds.length > MAX_EVENING_PHOTOS) throw invalid(`Pick up to ${MAX_EVENING_PHOTOS} photos.`)
    if (photoIds.some((photoId) => !db.rollPhotos.some((photo) => photo.id === photoId && photo.eventId === event.id))) {
      throw invalid('Those photos aren’t from this roll.')
    }
    const caption = input.caption?.trim() || null
    if (caption && caption.length > MAX_CAPTION_LENGTH) throw invalid(`Keep the caption under ${MAX_CAPTION_LENGTH} characters.`)

    const existing = db.evenings.find((record) => record.userId === user.id && record.eventId === event.id)
    const record: EveningRecord = {
      id: existing?.id ?? newId('ev'),
      userId: user.id,
      eventId: event.id,
      photoIds,
      caption,
      audience: input.audience,
      createdAt: existing?.createdAt ?? nowIso(),
    }
    db.evenings = [...db.evenings.filter((candidate) => candidate !== existing), record]
    saveDb()
    return copy(record)
  },

  async removeEvening(eventId) {
    await latency(0.6)
    const db = getDb()
    const user = requireUser(db)
    db.evenings = db.evenings.filter((record) => !(record.userId === user.id && record.eventId === eventId))
    saveDb()
  },
}
