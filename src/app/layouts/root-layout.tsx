import { lazy, Suspense } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'

import { BlossomFall } from '@/components/ambient/blossom-fall'

// The role switcher is only ever bundled into development builds.
const RoleSwitcher = import.meta.env.DEV ? lazy(() => import('@/dev/role-switcher')) : null

export function RootLayout() {
  const { pathname } = useLocation()
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-100 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <Outlet />
      {/* The admin tools stay plain. */}
      {pathname.startsWith('/admin') ? null : <BlossomFall />}
      <ScrollRestoration />
      {RoleSwitcher ? (
        <Suspense fallback={null}>
          <RoleSwitcher />
        </Suspense>
      ) : null}
    </>
  )
}
