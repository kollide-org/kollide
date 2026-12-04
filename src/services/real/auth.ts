import { ServiceError } from '../errors'
import type { AuthService } from '../interfaces'
import type { Session } from '../types'
import { supabase } from './client'
import { backendError, toServiceError, unwrap } from './errors'
import { toProfile, toUser, type MyProfileRow } from './profile-map'
import { reference } from './reference'

/** Supabase Auth's code lifetime, `otp_expiry` in supabase/config.toml (and the same in the hosted projects). */
const CODE_LIFETIME_SECONDS = 600

/** Where Google sends people back. Must be listed in Supabase Auth's redirect URLs. */
const callbackUrl = () => `${window.location.origin}/auth/callback`

/** Builds the frontend's session from Supabase's: who they are, their role and status, and their profile. */
async function loadSession(): Promise<Session | null> {
  const { data } = await supabase.auth.getSession()
  const authUser = data.session?.user
  if (!authUser) return null
  const row = unwrap(await supabase.rpc('get_my_profile')) as unknown as MyProfileRow | null
  // A signed-in account always has a profile row (`handle_new_user`). Without one it was deleted.
  if (!row) {
    await supabase.auth.signOut({ scope: 'local' })
    return null
  }
  const user = toUser(row, authUser)
  const profile = user.onboardingComplete ? toProfile(row, await reference(), authUser.created_at) : null
  return { user, profile }
}

/** After a code or a redirect, the session must exist; anything else is a failed sign-in. */
async function requireSession(): Promise<Session> {
  const session = await loadSession()
  if (!session) throw new ServiceError('unauthenticated', 'You’re not signed in. Try again.')
  return session
}

export const realAuthService: AuthService = {
  getSession: loadSession,

  async signInWithGoogle() {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callbackUrl() } })
    if (error) throw toServiceError(error)
    // The browser is leaving for Google. The session is picked up on /auth/callback, so this never resolves.
    return new Promise<Session>(() => {})
  },

  async requestEmailCode(email) {
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } })
    if (error) throw toServiceError(error)
    return { email, expiresInSeconds: CODE_LIFETIME_SECONDS }
  },

  async verifyEmailCode(email, code) {
    const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' })
    if (error) throw error.status === 429 ? toServiceError(error) : backendError('invalid_code', error.message)
    return requireSession()
  },

  async signOut() {
    const { error } = await supabase.auth.signOut()
    // Signing out locally always works, even when the server can't be reached.
    if (error) await supabase.auth.signOut({ scope: 'local' })
  },

  async deleteAccount() {
    unwrap(await supabase.rpc('delete_my_account'))
    await supabase.auth.signOut({ scope: 'local' })
  },

  onSessionChange(listener) {
    // Keep the callback light: calling Supabase from inside it can deadlock.
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') setTimeout(listener, 0)
    })
    return () => data.subscription.unsubscribe()
  },
}
