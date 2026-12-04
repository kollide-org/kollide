import { ServiceError, type ServiceErrorCode } from '../errors'

/**
 * The database and the Worker fail with short codes (`event_full`, `not_active`, ...).
 * Screens switch on `ServiceError.code` and some show `message`, so each backend code
 * maps to one of the frontend's codes and a sentence a member can act on.
 */
const CODE: Record<string, ServiceErrorCode> = {
  not_signed_in: 'unauthenticated',
  unauthorized: 'unauthenticated',
  not_allowed: 'forbidden',
  forbidden: 'forbidden',
  own_event: 'forbidden',
  not_active: 'account_on_hold',
  account_on_hold: 'account_on_hold',
  not_found: 'not_found',
  photo_not_found: 'not_found',
  no_profile: 'not_found',
  already_requested: 'conflict',
  already_onboarded: 'conflict',
  already_in_squad: 'conflict',
  already_checked_in: 'conflict',
  already_reviewed: 'conflict',
  already_submitted: 'conflict',
  already_appealed: 'conflict',
  already_resolved: 'conflict',
  already_host: 'conflict',
  application_pending: 'conflict',
  slug_taken: 'conflict',
  event_full: 'conflict',
  squad_full: 'conflict',
  payments_disabled: 'forbidden',
  payments_off: 'forbidden',
  payments_not_implemented: 'not_implemented',
}

const MESSAGE: Record<string, string> = {
  not_signed_in: 'Sign in to do that.',
  not_allowed: 'You don’t have access to that.',
  not_active: 'Your account is on hold while we look into a report, so you can’t do that right now.',
  not_found: 'We couldn’t find that. It may have been removed.',
  not_onboarded: 'Finish setting up your profile first.',
  rate_limited: 'That’s a lot of tries in a short time. Wait a minute and try again.',
  age_not_allowed: 'This event is for a different age group.',
  women_only: 'This event is for women only.',
  event_full: 'This event is full.',
  squad_full: 'This squad is full.',
  event_started: 'This event has already started.',
  event_not_open: 'This event isn’t taking requests.',
  already_requested: 'You’ve already asked to join.',
  already_in_squad: 'You’re already in a squad for this event.',
  feedback_closed: 'Feedback for this event has closed.',
  outside_window: 'Check-in is open from two hours before the start until four hours after.',
  too_large: 'That photo is too large. Try a smaller one.',
  too_many_uploads: 'That’s a lot of uploads today. Try again tomorrow.',
  invalid_type: 'That file isn’t a photo we can use.',
  upload_failed: 'The photo didn’t upload. Check your connection and try again.',
  payments_disabled: 'Tickets for this event are sold on the partner’s site.',
  payments_off: 'Tickets for this event are sold on the partner’s site.',
  invalid_code: 'That code isn’t right, or it has expired. Check the latest email.',
}

const FALLBACK = 'That didn’t work. Try again in a moment.'

/** A ServiceError for a backend code, with its frontend code and sentence. */
export function backendError(code: string, detail?: string): ServiceError {
  const error = new ServiceError(CODE[code] ?? 'validation', MESSAGE[code] ?? FALLBACK)
  // Keep the backend code for logs and for adapters that need to tell cases apart.
  Object.assign(error, { backendCode: code, detail })
  return error
}

/** The backend code a ServiceError was made from, if any. */
export function backendCodeOf(error: unknown): string | null {
  return error instanceof ServiceError && 'backendCode' in error ? String(error.backendCode) : null
}

interface PostgrestLike {
  code?: string
  message?: string
  status?: number
}

/** Turns a PostgREST or Supabase Auth error into a ServiceError. */
export function toServiceError(error: PostgrestLike): ServiceError {
  const message = error.message ?? ''
  // `raise exception 'event_full'` arrives as code P0001 with the short code as its message.
  if (error.code === 'P0001' && /^[a-z_]+$/.test(message)) return backendError(message)
  // Missing grant or a row-level security refusal.
  if (error.code === '42501') return backendError('not_allowed', message)
  if (error.code === 'PGRST301' || error.status === 401) return backendError('not_signed_in', message)
  if (error.status === 429) return backendError('rate_limited', message)
  return new ServiceError('unknown', FALLBACK)
}

/** Unwraps a Supabase `{ data, error }` result, throwing a ServiceError on failure. */
export function unwrap<T>(result: { data: T; error: PostgrestLike | null }): T {
  if (result.error) throw toServiceError(result.error)
  return result.data
}
