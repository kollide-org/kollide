import type { Session } from '../types'

export interface AuthService {
  /** The signed-in session, or `null` for a visitor. */
  getSession(): Promise<Session | null>
  /** Real services leave for Google and never resolve; the session is read on /auth/callback. */
  signInWithGoogle(): Promise<Session>
  /** Step one of email sign-in: send a 6-digit code. */
  requestEmailCode(email: string): Promise<{ email: string; expiresInSeconds: number }>
  /** Step two: check the code and sign in. Creates the account if it is new. */
  verifyEmailCode(email: string, code: string): Promise<Session>
  signOut(): Promise<void>
  deleteAccount(): Promise<void>
  /**
   * Calls `listener` when someone signs in or out outside the app's own calls: back from
   * Google, in another tab, or when the session expires. Returns a function that stops it.
   * The mock has no such events and leaves it out.
   */
  onSessionChange?(listener: () => void): () => void
}
