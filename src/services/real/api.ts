import { ServiceError } from '../errors'
import { backendError } from './errors'

const client = () => import('./client').then((module) => module.supabase)

/** The Worker's base URL, without a trailing slash. */
export function apiBase(): string {
  const base = import.meta.env.VITE_API_URL
  if (!base) throw new ServiceError('unknown', 'VITE_API_URL is not set.')
  return base.replace(/\/$/, '')
}

/** Calls our Worker with the person's access token. Errors carry the Worker's short code. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const supabase = await client()
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  const res = await fetch(`${apiBase()}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...init.headers },
  })
  const body = (await res.json().catch(() => ({}))) as { error?: string } & Record<string, unknown>
  if (!res.ok) throw backendError(typeof body.error === 'string' ? body.error : res.status === 401 ? 'not_signed_in' : 'unknown')
  return body as T
}

/** Where a public image key is served from. Keys are random UUIDs, so the URL is safe to share. */
export function mediaUrl(key: string): string {
  if (/^(https?:|data:|blob:)/.test(key)) return key
  const base = (import.meta.env.VITE_MEDIA_URL ?? '').replace(/\/$/, '')
  return `${base}/${key}`
}
