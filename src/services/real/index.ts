import { ServiceError } from '../errors'
import type { Services } from '../interfaces'
import { realAuthService } from './auth'

/**
 * The real backend: Supabase (`./client`) and the Worker (`./api`).
 *
 * Services are connected one area at a time (docs/backend/frontend-gap-map.md). Until a
 * service is connected, each of its methods rejects with `not_implemented`.
 */
function notImplemented<T extends object>(name: string): T {
  return new Proxy({} as T, {
    get: (_target, method) => () =>
      Promise.reject(new ServiceError('not_implemented', `${name}.${String(method)} has no real implementation yet.`)),
  })
}

export const realServices: Services = {
  authService: realAuthService,
  profileService: notImplemented('profileService'),
  eventService: notImplemented('eventService'),
  bookingService: notImplemented('bookingService'),
  squadService: notImplemented('squadService'),
  reviewService: notImplemented('reviewService'),
  paymentService: notImplemented('paymentService'),
  adminService: notImplemented('adminService'),
  notificationService: notImplemented('notificationService'),
  settingsService: notImplemented('settingsService'),
  memoryService: notImplemented('memoryService'),
}
