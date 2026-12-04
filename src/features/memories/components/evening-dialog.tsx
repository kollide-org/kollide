import * as m from 'motion/react-m'
import { useReducedMotion } from 'motion/react'
import { ArrowUpRight, EyeOff, MapPin, UsersRound } from 'lucide-react'
import { useState } from 'react'

import { AppLink } from '@/components/shared/app-link'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { DAY_PART_LABELS } from '@/lib/day-part'
import { formatDay, formatTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Evening } from '@/services'

import { ConsentPhoto } from './consent-photo'
import { CheckedInStamp, DAY_PART_TINT, filmDate } from './evening-polaroids'

interface EveningDialogProps {
  evening: Evening
  viewerId?: string
  /** On your own profile: a way back to the roll to change the photos. */
  own?: boolean
  onOpenChange: (open: boolean) => void
}

/** One Evening, opened like the invitation card turning over. */
export function EveningDialog({ evening, viewerId, own = false, onOpenChange }: EveningDialogProps) {
  const [shown, setShown] = useState(0)
  const reduce = useReducedMotion()
  const photo = evening.photos[shown] ?? evening.photos[0]
  const blurred = evening.photos.some((candidate) => candidate.faces.some((face) => !face.clear))

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] gap-0 overflow-y-auto border-none bg-transparent p-0 shadow-none sm:max-w-lg" showCloseButton={false}>
        <div className="[perspective:1400px]">
          <m.div
            initial={reduce ? { opacity: 0 } : { rotateY: -80, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { rotateY: 0, opacity: 1 }}
            transition={{ type: 'spring', visualDuration: 0.55, bounce: 0.18 }}
            className="relative origin-left rounded-[4px] bg-card p-3 pb-5 shadow-overlay sm:p-4 sm:pb-6"
          >
            <div className="relative overflow-hidden rounded-[2px]">
              {photo ? <ConsentPhoto photo={photo} viewerId={viewerId} labelled eager /> : <div className="aspect-square bg-muted" />}
              <span aria-hidden="true" className="absolute inset-0 mix-blend-soft-light" style={{ background: DAY_PART_TINT[evening.dayPart] }} />
              <span aria-hidden="true" className="film-date absolute right-3 bottom-2 text-sm">
                {filmDate(evening.startsAt)}
              </span>
              <CheckedInStamp className="absolute top-3 right-3 rotate-6" />
            </div>

            {evening.photos.length > 1 ? (
              <ul className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="Photos in this Evening">
                {evening.photos.map((candidate, index) => (
                  <li key={candidate.id} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => setShown(index)}
                      aria-pressed={index === shown}
                      aria-label={`Photo ${index + 1} of ${evening.photos.length}`}
                      className={cn(
                        'block size-14 overflow-hidden rounded-[3px] ring-offset-2 ring-offset-card transition-opacity sm:size-16',
                        index === shown ? 'ring-2 ring-primary' : 'opacity-70 hover:opacity-100',
                      )}
                    >
                      <ConsentPhoto photo={candidate} decorative />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="mt-4 px-1">
              <DialogTitle className="text-h3">{evening.title}</DialogTitle>
              <DialogDescription asChild>
                <div className="mt-2 grid gap-1.5 text-sm text-muted-foreground">
                  <p className="flex items-center gap-2">
                    <MapPin className="size-4 shrink-0" aria-hidden="true" />
                    {evening.area} · {formatDay(evening.startsAt)}, {formatTime(evening.startsAt)} · {DAY_PART_LABELS[evening.dayPart]}
                  </p>
                  <p className="flex items-center gap-2">
                    <UsersRound className="size-4 shrink-0" aria-hidden="true" />
                    {evening.guestCount} checked in{evening.hostFirstName ? `, hosted by ${evening.hostFirstName}` : ''}
                  </p>
                </div>
              </DialogDescription>
              {evening.caption ? <p className="mt-4 font-display text-h4 leading-snug">“{evening.caption}”</p> : null}

              <div className="mt-4 flex flex-wrap gap-2">
                {evening.audience === 'only_there' ? (
                  <Badge variant="secondary">
                    <EyeOff aria-hidden="true" />
                    Only people who were there
                  </Badge>
                ) : null}
              </div>
              {blurred ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  Blurred faces belong to people who haven’t said yes to being shown. Only the people who were there see the clear photo.
                </p>
              ) : null}

              <div className="mt-5 flex flex-wrap items-center gap-2">
                {own ? (
                  <Button asChild variant="soft" size="sm">
                    <AppLink to={`/app/rolls/${evening.eventId}`}>Change photos in the roll</AppLink>
                  </Button>
                ) : null}
                <Button asChild variant="ghost" size="sm">
                  <AppLink to={`/app/events/${evening.eventSlug}`}>
                    The event
                    <ArrowUpRight aria-hidden="true" />
                  </AppLink>
                </Button>
                <Button variant="ghost" size="sm" className="ml-auto" onClick={() => onOpenChange(false)}>
                  Close
                </Button>
              </div>
            </div>
          </m.div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
