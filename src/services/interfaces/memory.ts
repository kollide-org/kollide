import type {
  EveningInput,
  EveningRecord,
  ID,
  NewRollPhoto,
  PreviewAudience,
  ProfileMemories,
  Roll,
  RollPhotoView,
  RollSummary,
} from '../types'

export interface MemoryService {
  /**
   * Someone's Evenings, chapters and trust strip, cut down to what the viewer
   * may see. On your own profile, `previewAs` shows it as another viewer would.
   */
  getProfileMemories(userId: ID, options?: { previewAs?: PreviewAudience }): Promise<ProfileMemories>
  /** Rolls from every event you were checked in at, or hosted, newest first. */
  listMyRolls(): Promise<RollSummary[]>
  /** Only for people checked in at the event, and its host. */
  getRoll(eventId: ID): Promise<Roll>
  /** Adds photos to a roll. Everyone tagged is asked once, when the roll develops. */
  addRollPhotos(eventId: ID, photos: NewRollPhoto[]): Promise<RollPhotoView[]>
  /** Answers for photos you are in. "No" keeps your face blurred everywhere outside the roll. */
  answerTags(eventId: ID, answers: { photoId: ID; answer: 'yes' | 'no' }[]): Promise<void>
  /** Creates or replaces your Evening for an event, once its roll has developed. */
  saveEvening(input: EveningInput): Promise<EveningRecord>
  removeEvening(eventId: ID): Promise<void>
}
