import type { ID, ISODateTime } from './common'

export type NotificationKind =
  | 'request_received'
  | 'request_approved'
  | 'request_declined'
  | 'request_waitlisted'
  | 'waitlist_promoted'
  | 'reconfirm'
  | 'squad_request'
  | 'squad_approved'
  | 'payment'
  | 'refund'
  | 'feedback_open'
  | 'connection'
  /** People in your photos are asked once per roll whether their face may show. */
  | 'photo_consent'
  | 'host_application'
  | 'event_review'
  | 'account'

export interface Notification {
  id: ID
  userId: ID
  kind: NotificationKind
  title: string
  body: string
  /** An in-app path to open, if there is one. */
  href: string | null
  read: boolean
  createdAt: ISODateTime
}
