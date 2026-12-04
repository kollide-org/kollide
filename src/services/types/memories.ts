import type { ID, ISODateTime } from './common'
import type { EventCategory } from './event'
import type { Area, Zone } from './places'
import type { PersonPreview, Reliability } from './user'

/**
 * Memories: the profile beyond the card. Its unit is an Evening, an event the
 * member was checked in at, with photos from that event's Shared Roll. Nobody
 * follows anybody: what you can see of someone depends on having met them.
 */

/**
 * A person in a photo. Their face shows clearly outside the event's roll only
 * once they have said yes.
 */
export type TagConsent = 'pending' | 'yes' | 'no'

export interface PhotoTag {
  userId: ID
  /** The centre of the face, as a percentage of the photo's width and height. */
  x: number
  y: number
  /** The face's radius, as a percentage of the photo's width. */
  r: number
  consent: TagConsent
}

/** A face's radius when someone tags it by tapping, as a percentage of the photo's width. */
export const DEFAULT_FACE_RADIUS = 9

/** One photo in an event's Shared Roll, as stored. */
export interface RollPhoto {
  id: ID
  eventId: ID
  uploaderId: ID
  url: string
  alt: string
  tags: PhotoTag[]
  uploadedAt: ISODateTime
}

/** Who can see one Evening, on top of the profile-wide rules. */
export type EveningAudience = 'profile' | 'only_there'

/** An Evening as stored: a member's own pick of photos from one roll. */
export interface EveningRecord {
  id: ID
  userId: ID
  eventId: ID
  /** Photos from that event's roll, in the order chosen. One to six. */
  photoIds: ID[]
  caption: string | null
  audience: EveningAudience
  createdAt: ISODateTime
}

/**
 * A face in a photo, as a profile shows it. A face that isn't clear carries
 * no name and a stand-in id, unless it is the viewer's own.
 */
export interface FaceSpot {
  userId: ID
  firstName: string
  x: number
  y: number
  r: number
  /** False until this person says yes. Their face is shown softly blurred. */
  clear: boolean
  consent: TagConsent
}

export interface ShownPhoto {
  id: ID
  url: string
  alt: string
  faces: FaceSpot[]
}

export type DayPartName = 'dawn' | 'day' | 'golden' | 'dusk' | 'night'

/** An Evening, ready to show on a profile. */
export interface Evening {
  id: ID
  eventId: ID
  eventSlug: string
  title: string
  area: Area
  zone: Zone
  category: EventCategory
  startsAt: ISODateTime
  /** The light it happened in, in Bengaluru, which tints the polaroid. */
  dayPart: DayPartName
  /** Always true: an Evening can only exist for an event its owner was checked in at. */
  checkedIn: true
  hostFirstName: string | null
  caption: string | null
  audience: EveningAudience
  photos: ShownPhoto[]
  /** How many people were checked in. */
  guestCount: number
}

export type ChapterKind = 'neighbourhood' | 'kind' | 'season' | 'people'

/** A group of Evenings that forms by itself. Nobody has to make one. */
export interface Chapter {
  id: string
  kind: ChapterKind
  title: string
  /** "4 evenings", or "Since March". */
  subtitle: string
  eveningIds: ID[]
  coverUrl: string | null
  /** For a neighbourhood chapter, the area, so it can wear the area's postcard drawing. */
  area: Area | null
  /** For a chapter about a person. */
  person: PersonPreview | null
}

/**
 * What a viewer may see of someone's memories. There are no followers:
 * - `card`: everyone in the app. The Hinge-style card only.
 * - `visit_pass`: a host, while this person's request to their event is open. Evenings, until the event ends.
 * - `met`: people who were checked in at the same event. Evenings and chapters.
 * - `connection`: both said "meet again". Everything, including chapters about people.
 * - `open_book`: the member chose to show everything to everyone.
 * - `self`: your own profile.
 */
export type ProfileAccess = 'card' | 'visit_pass' | 'met' | 'connection' | 'open_book' | 'self'

/** Who you can preview your own profile as. */
export type PreviewAudience = 'card' | 'visit_pass' | 'met' | 'connection'

/** Why the memories are hidden from this viewer. */
export type LockedReason = 'never_met' | 'women_see_more'

/** In place of follower counts. Every number is worked out from check-ins and reviews. */
export interface TrustStrip {
  /** Events checked in at. */
  evenings: number
  reliability: Reliability | null
  /** Events hosted that have finished. */
  hosted: number
  /** Different people who said they would meet this person again. */
  meetAgain: number
}

export interface ProfileMemories {
  userId: ID
  firstName: string
  access: ProfileAccess
  lockedReason: LockedReason | null
  /** For a visit pass: when it ends, and the event it is for. */
  visitPass: { eventTitle: string; endsAt: ISODateTime } | null
  trust: TrustStrip
  evenings: Evening[]
  chapters: Chapter[]
  /** Evenings this viewer cannot see, for example ones kept to the people who were there. */
  hiddenEvenings: number
}

/** A photo inside a roll. Everyone who was there sees every face clearly. */
export interface RollPhotoView {
  id: ID
  url: string
  alt: string
  uploader: PersonPreview
  mine: boolean
  tags: (PhotoTag & { firstName: string })[]
  uploadedAt: ISODateTime
}

/** One event's Shared Roll, for someone who was there. */
export interface Roll {
  eventId: ID
  eventSlug: string
  eventTitle: string
  area: Area
  startsAt: ISODateTime
  endsAt: ISODateTime
  coverUrl: string
  /** The morning after. Until then only your own photos are visible, like film being developed. */
  developsAt: ISODateTime
  developed: boolean
  /** Every photo in the roll, including the ones still developing. */
  photoCount: number
  /** Everything once developed. Before that, only your own. */
  photos: RollPhotoView[]
  /** Everyone checked in, and the host. They can be tagged. */
  people: PersonPreview[]
  /** Photos you are in and have not answered yet. Asked once, together, when the roll develops. */
  askingYou: RollPhotoView[]
  myEvening: EveningRecord | null
  /** Only people who were checked in can make an Evening. A host can add photos but has no Evening. */
  canMakeEvening: boolean
}

/** A roll on your own profile's "Your rolls" list. */
export interface RollSummary {
  eventId: ID
  eventTitle: string
  startsAt: ISODateTime
  coverUrl: string
  developsAt: ISODateTime
  developed: boolean
  photoCount: number
  askingYou: number
  hasEvening: boolean
}

export interface NewRollPhoto {
  /** A data URL from the photo picker, already scaled down. */
  url: string
  alt: string
  tags: { userId: ID; x: number; y: number }[]
}

export interface EveningInput {
  eventId: ID
  photoIds: ID[]
  caption?: string
  audience: EveningAudience
}

export const MAX_EVENING_PHOTOS = 6
export const MAX_CAPTION_LENGTH = 140
