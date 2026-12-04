import { ageFromDateOfBirth } from '@/domain/time'

import type { AccountStatus, Gender, Profile, ProfilePrompt, Role, User } from '../types'
import { isLanguage, type SpokenLanguage } from '../types/languages'
import { findLocality, OPEN_CITY } from '../types/places'
import { PROFILE_PROMPTS } from '../types/prompts'
import { mediaUrl } from './api'
import { labelsOf, type Reference } from './reference'

/** What `public.get_my_profile()` returns. */
export interface MyProfileRow {
  id: string
  first_name: string | null
  area_id: number | null
  bio_prompts: { prompt: string; answer: string }[] | null
  is_verified: boolean
  onboarding_completed_at: string | null
  last_name: string | null
  phone: string | null
  date_of_birth: string | null
  gender: Gender | null
  email: string | null
  status: AccountStatus
  photos: { position: number; key: string }[]
  interest_ids: number[]
  language_ids: number[]
  roles: ('admin' | 'host')[]
}

/** The highest role held. Everyone signed in is at least a member. */
export function roleOf(roles: readonly string[]): Role {
  if (roles.includes('admin')) return 'admin'
  if (roles.includes('host')) return 'host'
  return 'member'
}

export function toUser(row: MyProfileRow, auth: { email?: string | null; created_at: string }): User {
  return {
    id: row.id,
    role: roleOf(row.roles),
    status: row.status,
    email: row.email ?? auth.email ?? '',
    phone: row.phone,
    lastName: row.last_name,
    dateOfBirth: row.date_of_birth,
    onboardingComplete: row.onboarding_completed_at !== null,
    // Consent is recorded in `consents` at onboarding; finishing onboarding requires it.
    consentAcceptedAt: row.onboarding_completed_at,
    createdAt: auth.created_at,
  }
}

/** Stored prompts are `{ prompt, answer }`; the frontend keys them by its prompt list. */
function toPrompt(stored: { prompt: string; answer: string }): ProfilePrompt {
  const known = PROFILE_PROMPTS.find((definition) => definition.question === stored.prompt || definition.promptId === stored.prompt)
  return { promptId: known?.promptId ?? stored.prompt, question: known?.question ?? stored.prompt, answer: stored.answer }
}

/**
 * The member's own profile, as the frontend shows it.
 *
 * Until the shared-differences migration (step 2 of the gap map), the backend has no city,
 * zone, language level, workplace, photo alt text or game prompts. Those are filled with the
 * values below, which match what the backend can hold today: Bengaluru, the listed locality's
 * zone, "fluent", no workplace.
 */
export function toProfile(row: MyProfileRow, ref: Reference, joinedAt: string): Profile {
  const area = row.area_id === null ? '' : (ref.byId.areas.get(row.area_id)?.label ?? '')
  const firstName = row.first_name ?? ''
  const languages: SpokenLanguage[] = labelsOf(ref, 'languages', row.language_ids)
    .filter(isLanguage)
    .map((language) => ({ language, level: 'fluent' }))
  return {
    userId: row.id,
    firstName,
    age: row.date_of_birth ? ageFromDateOfBirth(row.date_of_birth, new Date()) : 0,
    gender: row.gender ?? 'prefer_not_to_say',
    city: OPEN_CITY,
    area,
    zone: findLocality(OPEN_CITY, area)?.zone ?? 'central',
    interests: labelsOf(ref, 'interests', row.interest_ids),
    languages,
    prompts: (row.bio_prompts ?? []).map(toPrompt),
    photos: row.photos.map((photo, index) => ({
      id: photo.key,
      url: mediaUrl(photo.key),
      alt: `Photo ${index + 1} of ${firstName}`,
      // The backend counts positions from 1; the frontend's main photo is 0.
      position: photo.position - 1,
    })),
    verification: { status: row.is_verified ? 'verified' : 'unverified', submittedAt: null, reviewedAt: null },
    workplace: null,
    joinedAt,
  }
}
