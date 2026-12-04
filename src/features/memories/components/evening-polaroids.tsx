import * as m from 'motion/react-m'
import { Check, Images } from 'lucide-react'

import { bengaluruClock } from '@/domain/time'
import { formatDay } from '@/lib/format'
import { spring } from '@/lib/motion'
import { cn } from '@/lib/utils'
import type { DayPartName, Evening } from '@/services'

import { ConsentPhoto } from './consent-photo'

/** The light an evening happened in, laid over its photo like the colour cast of film. */
export const DAY_PART_TINT: Record<DayPartName, string> = {
  dawn: 'linear-gradient(160deg, rgb(255 176 133 / 0.38), transparent 65%)',
  day: 'linear-gradient(160deg, rgb(255 244 214 / 0.18), transparent 60%)',
  golden: 'linear-gradient(160deg, rgb(255 178 74 / 0.42), rgb(255 120 60 / 0.1) 70%)',
  dusk: 'linear-gradient(160deg, rgb(230 110 140 / 0.4), rgb(120 70 140 / 0.15) 75%)',
  night: 'linear-gradient(160deg, rgb(60 70 160 / 0.32), rgb(20 20 60 / 0.2) 80%)',
}

/** "27 11 ’26", the way a disposable camera prints the date. */
export function filmDate(iso: string): string {
  const { year, month, day } = bengaluruClock(new Date(iso))
  return `${String(day).padStart(2, ' ')} ${String(month + 1).padStart(2, '0')} ’${String(year).slice(2)}`
}

/** The stamp an Evening carries, because it can only exist for an event you were checked in at. */
export function CheckedInStamp({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'pointer-events-none inline-flex size-16 -rotate-12 flex-col items-center justify-center rounded-full border-2 border-double border-primary bg-card/95 text-primary shadow-card',
        className,
      )}
    >
      <Check className="size-4" strokeWidth={3} aria-hidden="true" />
      <span className="text-[0.5625rem] leading-tight font-bold tracking-[0.12em] uppercase">Checked</span>
      <span className="text-[0.5625rem] leading-tight font-bold tracking-[0.12em] uppercase">in</span>
    </span>
  )
}

const TILT = [-2.2, 1.6, -1, 2.4, -1.8, 0.8, -2.6, 1.2]

interface EveningPolaroidsProps {
  evenings: Evening[]
  viewerId?: string
  onOpen: (evening: Evening) => void
}

/**
 * Evenings as polaroids, scattered a little, the way place cards are. Each
 * one is a real event its owner was checked in at.
 */
export function EveningPolaroids({ evenings, viewerId, onOpen }: EveningPolaroidsProps) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 pt-3 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
      {evenings.map((evening, index) => {
        const tilt = TILT[index % TILT.length]
        const [cover] = evening.photos
        return (
          <m.li
            key={evening.id}
            initial={{ opacity: 0, y: 18, rotate: tilt * 2 }}
            whileInView={{ opacity: 1, y: 0, rotate: tilt }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ ...spring.soft, delay: Math.min(index, 6) * 0.05 }}
          >
            <button
              type="button"
              onClick={() => onOpen(evening)}
              className="group relative block w-full rounded-[3px] bg-card p-2 pb-3.5 text-left shadow-card transition-[transform,box-shadow] duration-300 ease-out-soft hover:-translate-y-1 hover:shadow-lift focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:p-2.5 sm:pb-4"
            >
              <span className="relative block overflow-hidden rounded-[2px]">
                {cover ? <ConsentPhoto photo={cover} viewerId={viewerId} decorative /> : <span className="block aspect-square bg-muted" />}
                <span aria-hidden="true" className="absolute inset-0 mix-blend-soft-light" style={{ background: DAY_PART_TINT[evening.dayPart] }} />
                <span aria-hidden="true" className="film-date absolute right-2 bottom-1.5 text-[0.6875rem] sm:text-xs">
                  {filmDate(evening.startsAt)}
                </span>
                {evening.photos.length > 1 ? (
                  <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-brand-ink/60 px-2 py-0.5 text-xs font-semibold text-brand-antique backdrop-blur-sm">
                    <Images className="size-3.5" aria-hidden="true" />
                    {evening.photos.length}
                    <span className="sr-only">photos</span>
                  </span>
                ) : null}
              </span>
              <CheckedInStamp className="absolute -top-5 -left-4 scale-75 sm:-left-5 sm:scale-90" />
              <span className="mt-3 block px-0.5 font-display text-lg leading-tight text-balance sm:text-xl">{evening.title}</span>
              <span className="mt-1 block px-0.5 text-sm text-muted-foreground">
                {evening.area} · {formatDay(evening.startsAt)}
              </span>
              {evening.caption ? <span className="mt-1.5 line-clamp-2 block px-0.5 text-sm italic">“{evening.caption}”</span> : null}
            </button>
          </m.li>
        )
      })}
    </ul>
  )
}
