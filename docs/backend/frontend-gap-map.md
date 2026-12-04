# Frontend ↔ backend gap map

What `main`'s backend (Supabase migrations B0–B9, `workers/api`) already supports for each method of this frontend's services (`src/services/interfaces/*`), and what has to change.

**Decision (4 Dec 2026):** this frontend is the one going forward. The backend is changed to fit it. `main`'s own pages and its `src/services/types/*` layer are dropped; its `src/services/real/*.ts` Supabase calls are reused as the starting point for the new real services.

| Mark | Meaning |
|---|---|
| ✅ | The backend does it. Only a real-service adapter is needed (rename fields, map shapes). |
| 🟡 | The backend does most of it. A migration or function change is needed for the fields or rules the frontend has. |
| 🔴 | Nothing in the backend yet. |

## Progress

Decisions (4 Dec 2026): Settings and Memories are built before launch; paid events show "Book on the partner's site" (no checkout with the real backend).

| Step | Branch | State |
|---|---|---|
| 1. Foundation: Supabase client, Worker calls, image upload, real auth | `be/a1-foundation` | Done. `src/services/real/{client,api,errors,upload,reference,profile-map,auth}.ts`, `/auth/callback`. Profile fields that need step 2 (city, zone, language levels, workplace, alt text, game prompts) are filled with defaults in `profile-map.ts`. |
| 2. Shared differences migration | | Next |

## Summary

| Area | Methods | ✅ | 🟡 | 🔴 |
|---|---:|---:|---:|---:|
| Auth | 6 | 6 | | |
| Profile | 8 | 3 | 5 | |
| Events and hubs | 10 | 4 | 5 | 1 |
| Bookings, tickets, check-in | 12 | 7 | 5 | |
| Payments | 6 | | | 6 (put off to P1) |
| Squads | 8 | 6 | 1 | 1 |
| Feedback, reports, connections | 7 | 3 | 3 | 1 |
| Notifications | 3 | 3 | | |
| Settings | 2 | | | 2 |
| Admin | 20 | 15 | 4 | 1 |
| Memories | 7 | | | 7 |
| **Total** | **89** | **47** | **23** | **19** |

About half is adapter work only. The 🟡 rows mostly come from five shared differences, listed first.

## Shared differences

These cut across areas. Settle them once and most 🟡 rows become adapter work.

1. **Reference data: labels vs ids.** The frontend uses string constants (`INTERESTS`, `LANGUAGES`, `EVENT_CATEGORIES`, `POSITIVE_TAGS`, `LOCALITIES`). The backend uses reference tables with smallint ids (`interests`, `languages`, `categories`, `areas`, tags). Fix: seed the reference tables from the frontend's lists (same slugs and labels), and map slug ↔ id in the adapter or a `reference` call. The two tag lists differ today (frontend: "Great conversation", "Punctual"…; backend: `brought-good-energy`, `thoughtful`, `reliable`…), so they must be aligned.
2. **Places.** The frontend has `city`, any Bengaluru locality *or a typed-in area*, and a `zone`. The backend has only `area_id` (a reference row). Fix: add `city`, `area_text` and `zone` (or let `areas` grow from typed-in names) on `profiles` and `events`.
3. **Images.** The frontend passes image URLs (`{ url, alt }`). The backend stores R2 keys after an authorised upload through the worker (`/uploads`, `authorize_upload`, `upload_keys`). Fix: an upload step in the frontend (profile photos, selfie, event cover, roll photos) that calls the worker and hands the key to the RPC; alt text needs a column (`profile_photos.alt`, `events.cover_alt`).
4. **Category vocabularies differ** between the two sides:
   - private feedback: frontend `ran_late | was_rude | talked_over_people | other`; backend `made_uncomfortable | disrespectful | unsafe | not_as_described | harassment | other` (also used by `profile_tips`).
   - safety reports: frontend `harassment | inappropriate_behaviour | felt_unsafe | fake_profile | other`; backend `harassment | unsafe | fake_profile | inappropriate_content | spam | other`.
   - host rating: frontend three yes/no answers; backend three 1–5 scores.

   Fix: change the backend's check constraints to the frontend's values (with a mapping for existing rows), or map in the adapter where the meaning is the same.
5. **Payments are put off to P1** on the backend (`pending_payment`, `paid`, `expired`, `refunded` are reserved and never written; `payments_enabled` is off). The frontend has checkout, refunds and credit. Fix for v1: keep payments on the mock in development, and with the real backend show paid events as pay-at-venue or hide checkout behind `payments_enabled`.

## Auth: 6 ✅

| Method | Backend | Notes |
|---|---|---|
| `getSession` | ✅ Supabase session + `user_roles` + `profile_private.status` | Build `Session` (role, status) in the adapter. |
| `signInWithGoogle` | ✅ Supabase OAuth | Redirects instead of resolving with a `Session`: the session provider should read the session on return and subscribe to auth changes. |
| `requestEmailCode` | ✅ Supabase OTP | `expiresInSeconds` is a constant (Supabase's OTP lifetime). |
| `verifyEmailCode` | ✅ Supabase OTP | `handle_new_user` creates the profile row. |
| `signOut` | ✅ | |
| `deleteAccount` | ✅ `delete_my_account` | |

## Profile: 3 ✅, 5 🟡

| Method | Backend | Gap |
|---|---|---|
| `getMyProfile` | 🟡 `get_my_profile` | Missing: `city`, typed-in area, `zone`, `workplace`, language **levels** (fluent, conversational, learning), photo alt. Prompts: `normalize_prompts` keeps only `{prompt, answer}` (1–80 and 1–300 characters), so *This or that* and *Two truths and a lie* (`statements`, `lieIndex`) are lost; widen it. |
| `getProfileCard` | 🟡 `profile_cards` view (reputation: events attended, shows-up rate, top tags, is new) | Missing: events in common with the viewer (`private.shares_event` exists but returns a yes/no, not a list). Same profile fields as above. |
| `completeOnboarding` | 🟡 `complete_onboarding` | Same fields. Phone is required in the frontend. Conduct and privacy consent go to `consents` (exists). |
| `updateProfile` | 🟡 `update_my_profile`, `set_profile_photo`, `remove_profile_photo` | Same fields. Profile photos: backend allows 3 positions; check against the frontend's limit. |
| `submitVerificationSelfie` | ✅ upload + `submit_selfie` | Needs the upload step. |
| `getMyTips` | 🟡 `profile_tips` (via `myTips`) | Categories differ (shared difference 4). The frontend shows each tip with its appeal. |
| `getMyAppeals` | ✅ `appeals` | Map `account_status` ↔ `suspension`, `open` ↔ `under_review`. |
| `submitAppeal` | ✅ `create_appeal` | |

The backend also has `applyToHost`, `getMyHostApplication`, `exportMyData` and `setProfilePhoto`. The frontend has no member-facing "apply to host" or "export my data" yet.

## Events and hubs: 4 ✅, 5 🟡, 1 🔴

| Method | Backend | Gap |
|---|---|---|
| `listEvents` | 🟡 `search_events`, `featured_event_cards`, `event_cards` view | Event fields missing: `slug`, `summary`, `venueName`, `city`/`zone`, `houseRules` as a list (backend: one text), `coverAlt`, `hubId` (backend: `hub_events`, many to many), `featured` (backend: `featured_slots` with positions). Pricing: `partner_ticket` mode is missing; `amountInr` ↔ `price_paise`. Filters: frontend date presets, price and group-size buckets map onto `from/to`, `pricing`, `groupSize`. |
| `getEvent` | 🟡 `event_cards` + `get_my_booking` + `event_attendee_photos` | Lookup by slug needs an `events.slug` column. `EventDetail` adds the viewer's state and host summary: one RPC that returns it all would save round trips. |
| `getEventAddress` | ✅ `get_event_address` | `venueName` (see above). |
| `listSimilarEvents` | 🔴 | New RPC: same category or area, upcoming, not full. |
| `listHubs` | ✅ `hub_cards` | |
| `getActiveHub` | 🟡 `hubs` (`published`, `starts_on`, `ends_on`), `hub_event_cards` | The frontend has **one** active hub chosen by an admin, shown between its dates. The backend allows many published hubs. Add `hubs.active` (one at a time) or define "active" as published and within dates. Hub fields missing: `description`, artwork alt, `accentForeground` (any CSS colour vs hex only). |
| `listHostedEvents` | ✅ `my_events` | |
| `createEvent` | 🟡 `create_event` + `submit_event_for_review` + `set_event_cover` | The frontend creates and submits in one step. Same event fields as above; cover by upload key. |
| `updateEvent` | 🟡 `update_event` | Same fields. |
| `cancelEvent` | ✅ `cancel_event` | |

## Bookings, tickets and check-in: 7 ✅, 5 🟡

| Method | Backend | Gap |
|---|---|---|
| `listMyBookings` | 🟡 `my_bookings` | Needs the full event card and `feedbackOpen` per booking. Paid statuses are never written (payments put off). |
| `requestToJoin` | ✅ `request_to_join` | Rejects `account_on_hold` ✅. The optional `note` to the host has no column; add one or drop it. |
| `cancelBooking` | 🟡 `cancel_my_booking` (promotes the waitlist inside) | Returns nothing; the frontend shows who was promoted (`WaitlistPromotion`). Return it. |
| `reconfirm` | 🟡 `reconfirm_booking(token)` | The backend reconfirms by the emailed token; the frontend's "Still coming?" uses the booking id in the app. Add a by-booking variant for the signed-in member. |
| `getTicket` | ✅ `my_checkin_token` | |
| `listRequests` | ✅ `host_inbox` | |
| `decideRequest` | ✅ `decide_request` (approve, waitlist, decline) | The frontend caps accepting at 30% over capacity; the backend uses `events.overbook_pct` (0–50, default 0). Default it to 30 or set it on create. |
| `getHostCapacity` | 🟡 `private.event_taken_seats` | Not exposed. Add a host RPC. |
| `listAttendees` | ✅ `host_checkin_list` | |
| `checkIn` | ✅ `check_in_manual(booking_id)` | The adapter looks up the booking from event and user. |
| `checkInWithTicket` | ✅ `check_in(token)` | |
| `closeOutEvent` | 🟡 `private.finalise_event`, `admin_finalise_event_now` (admin only), `job_finalise_attendance` (scheduled) | Add a host RPC that returns attended and no-show counts. |

## Payments: 6 🔴 (put off to P1)

`startCheckout`, `pay`, `getRefundQuote`, `cancelAndRefund`, `listMyPayments`, `listMyCredits`. The backend deliberately has none for v1 (shared difference 5). No backend work now; decide how the frontend behaves with `VITE_SERVICES=real`.

## Squads: 6 ✅, 1 🟡, 1 🔴

| Method | Backend | Gap |
|---|---|---|
| `listSquadsForming` | 🔴 | Only per event (`event_squads`). Add a cross-event RPC: upcoming events, squads with room. |
| `listSquadsForEvent` | ✅ `event_squads` | |
| `listMySquads` | ✅ `my_squads` | |
| `getSquad` | ✅ `get_squad` | |
| `createSquad` | 🟡 `create_squad(event, meeting_point, name)` | Missing: `size` (4–6), `women_only`, meeting point's `minutes_before`; `name` is required in the frontend. |
| `requestToJoin` | ✅ `request_to_join_squad` | |
| `decideRequest` | ✅ `decide_squad_request` | |
| `leaveSquad` | ✅ `leave_squad` | |

## Feedback, reports and connections: 3 ✅, 3 🟡, 1 🔴

| Method | Backend | Gap |
|---|---|---|
| `listPendingFeedback` | ✅ `my_feedback_tasks` | |
| `getFeedbackForm` | ✅ `my_feedback_tasks` (people per event) | |
| `submitReview` | 🟡 `give_tags` + `tap_meet_again` + `submit_private_feedback` | One frontend call becomes up to three RPCs; `connected` comes from `tap_meet_again`'s `mutual`. Tags and private-feedback categories differ (shared differences 1 and 4). Better as one RPC so it is all-or-nothing. |
| `submitHostRating` | 🟡 `rate_host` | Yes/no answers vs 1–5 scores. |
| `submitSafetyReport` | 🟡 `report` | Categories differ. Puts a reported person on hold ✅. |
| `listConnections` | ✅ `my_connections` | |
| `listRepeatSuggestions` | 🔴 | The backend has a `repeat_event_group` **review flag**: an admin signal that the same group keeps rating each other. The frontend shows groups of three or more who all said yes, as a suggestion to meet again. New member-facing RPC needed; it must not clash with the collusion check. |

## Notifications: 3 ✅

`listNotifications`, `markRead`, `markAllRead` → `notifications` and `mark_notifications_read` (`ids = null` marks all). `kind` is free text, so new kinds are fine, but the names differ (backend `booking_approved`, `new_request`, `still_coming`…; frontend `request_approved`, `request_received`, `reconfirm`…): pick one list and map. New kind needed: `photo_consent`.

## Settings: 2 🔴

`getSettings`, `updateSettings`. The backend stores no member settings.

- **Privacy:** `showOnEventCards`, `openToMeetAgain`, `openBook`, `womenSeeMore`. Storing them is easy; each also has to be **enforced**: `event_attendee_photos` must leave out people who turned off `showOnEventCards`, `tap_meet_again` must refuse when the other person turned off `openToMeetAgain`, and the Memories rules use the last two.
- **Notifications:** topic × channel (email, push). `queue_email` and `notify` must check them. There is no push sending in the backend (email only, through Brevo); push would be new.
- Appearance (theme) stays on the device.

## Admin: 15 ✅, 4 🟡, 1 🔴

| Method | Backend | Gap |
|---|---|---|
| `listHostApplications` / `decideHostApplication` | ✅ `admin_list_host_applications`, `review_host_application` | |
| `listEventsForReview` / `decideEvent` | ✅ `events` (pending_review), `approve_event`, `reject_event` | Frontend status `declined` ↔ backend rejection with `review_note`. |
| `setEventFeatured` | 🟡 `feature_event(id, position 1–6)`, `unfeature_event` | The frontend toggles yes/no: pick the next free position, and handle all six being taken. |
| `listHubs` | ✅ | |
| `createHub` / `updateHub` | 🟡 `admin_upsert_hub`, `admin_set_hub_events` | Hub fields (see Events). |
| `setActiveHub` | 🔴 | One active hub (see `getActiveHub`). |
| `listReports` | ✅ `admin_list_reports` | |
| `updateReport` | 🟡 `admin_start_review`, `admin_resolve_report` | The frontend sets a status and free-text resolution; the backend has an outcome enum. |
| `listUsers` / `setUserStatus` | ✅ `admin_search_users`, `admin_set_user_status` | |
| `listVerificationQueue` / `decideVerification` | ✅ `admin_list_pending_verifications`, `review_verification` | The frontend decides by user, the backend by verification id. Selfies come through a signed link from the worker. |
| `listAppeals` / `decideAppeal` | ✅ | |
| `listCollusionFlags` | ✅ `admin_list_flags` | |
| `listPartnerLinks` / `updatePartnerLink` | ✅ `admin_list_partner_events`, `admin_set_partner_link` | |

The backend also has admin features with no screen yet: audit log, job health and runs, email usage, report detail, lifting a hold, flag resolution.

## Memories: 7 🔴

Nothing exists. Reuses: uploads (R2), check-ins (who was there), connections, notifications, cron jobs.

| Method | Needs |
|---|---|
| `getProfileMemories` | Access level of the viewer (self, connection, met, visit pass, card, open book) computed in SQL from check-ins, connections, `openBook`, `womenSeeMore` and gender (in `profile_private`, never exposed). Evenings with faces blurred unless consent is yes; chapters and trust strip. |
| `listMyRolls` | Events the member checked in at or hosted, with roll state. |
| `getRoll` | Only checked-in people and the host. Develops at 9 am Bengaluru time the morning after, at least 6 hours after the end (`rollDevelopsAt` in `src/domain/memories.ts`). |
| `addRollPhotos` | Upload through the worker (new purpose `roll_photo`), with face tags. |
| `answerTags` | Consent per tag: pending, yes, no. |
| `saveEvening` / `removeEvening` | 1–6 photos from the roll, caption up to 140 characters, audience `profile` or `only_there`. |

Plus a job that sends `photo_consent` notifications when a roll develops, and deletion rules for when someone deletes their account.

New tables: `roll_photos`, `photo_tags`, `evenings`, `evening_photos`; columns `open_book` and `women_see_more` in the new settings.

## Suggested order

1. **Foundation:** merge `main` into the branch (keep the frontend, keep `supabase/`, `workers/`, CI and docs; drop `main`'s pages and `services/types`), and set up the real-service skeleton and the image upload step.
2. **Shared differences 1–4** in one migration: reference data, places, image alt text, vocabularies.
3. **Adapters for the ✅ rows,** area by area (auth → profile → events → bookings → squads → feedback → notifications → admin), each tested against local Supabase.
4. **The 🟡 rows:** event and profile fields, hub rules, booking returns, squads fields.
5. **Settings** (storage and enforcement), then **Memories**.
6. **Payments:** decide the v1 behaviour; the backend work waits for P1.
