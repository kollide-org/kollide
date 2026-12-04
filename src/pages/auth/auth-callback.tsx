import { useEffect, useState } from 'react'

import { AppLink } from '@/components/shared/app-link'

/**
 * Google sends people back here. The Supabase client reads the code in the address while it
 * starts, and once the session is known the auth layout takes them on (to onboarding, or home).
 */
export function Component() {
  const [timedOut, setTimedOut] = useState(false)
  const [failed] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    return params.has('error') || params.has('error_description')
  })

  useEffect(() => {
    const timer = window.setTimeout(() => setTimedOut(true), 10_000)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <>
      <title>Signing in · Kollide</title>
      <div role="status">
        {failed || timedOut ? (
          <>
            <h1 className="text-h1">We couldn’t sign you in</h1>
            <p className="mt-4 text-lead text-muted-foreground">Google didn’t finish signing you in. Please try again.</p>
            <p className="mt-8">
              <AppLink to="/sign-in" className="font-medium text-primary underline underline-offset-4">
                Back to sign in
              </AppLink>
            </p>
          </>
        ) : (
          <h1 className="text-h1">Signing you in…</h1>
        )}
      </div>
    </>
  )
}
