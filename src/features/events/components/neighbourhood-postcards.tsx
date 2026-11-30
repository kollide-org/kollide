import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { Skeleton } from '@/components/ui/skeleton'
import { bengaluruClock } from '@/domain/time'
import { cn } from '@/lib/utils'
import type { EventListItem, Zone } from '@/services'
import { ZONE_LABELS } from '@/services/types'

import { filtersFromParams, filtersToParams } from '../filters'
import { useEvents } from '../queries'

const MAX_CARDS = 6

type Motif = 'cup' | 'music' | 'jasmine' | 'dosa' | 'leaf' | 'book'

/** Line drawings for the postcards. Simple strokes in the text colour, so they work in both themes. */
const MOTIFS: Record<Motif, string[]> = {
  cup: ['M14 26h26v10a10 10 0 0 1-10 10h-6a10 10 0 0 1-10-10z', 'M40 29h4a4 4 0 0 1 0 8h-4', 'M20 14c0 3 3 3 3 6M27 12c0 3 3 3 3 6M34 14c0 3 3 3 3 6', 'M10 50h36'],
  music: ['M22 42V16l20-4v26', 'M22 22l20-4', 'M22 42a5 4 0 1 1-1-3M42 38a5 4 0 1 1-1-3'],
  jasmine: [
    'M30 30c-6-4-8-12-2-16 4 4 4 12 2 16z',
    'M30 30c5-5 13-5 15 1-5 3-12 2-15-1z',
    'M30 30c4 5 3 13-3 15-3-5-1-12 3-15z',
    'M30 30c-5 4-13 3-15-3 5-3 12-2 15 3z',
    'M30 30c-6-1-11-7-8-12 5 1 9 7 8 12z',
    'M30 46v8',
  ],
  dosa: ['M8 46 46 20l4 6-38 22z', 'M18 40l4 6M28 34l4 6M38 28l4 6', 'M8 52h44'],
  leaf: ['M12 48C14 26 30 14 50 12c-2 20-14 34-38 36z', 'M12 48 40 22M24 37l-2-9M32 30l-1-9M24 37l9 1M32 30l9 0'],
  book: ['M10 16c8-3 14-3 20 2v32c-6-5-12-5-20-2z', 'M50 16c-8-3-14-3-20 2v32c6-5 12-5 20-2z'],
}

/** A drawing for places people know by something. Anywhere else gets one by its name. */
const KNOWN: Record<string, Motif> = {
  Indiranagar: 'cup',
  Koramangala: 'music',
  Malleshwaram: 'jasmine',
  Basavanagudi: 'dosa',
  Jayanagar: 'leaf',
  'Cubbon Park': 'leaf',
  'Church Street': 'book',
  'MG Road': 'music',
  'HSR Layout': 'cup',
  Hebbal: 'leaf',
}
const ORDER: Motif[] = ['cup', 'music', 'jasmine', 'dosa', 'leaf', 'book']

function motifFor(area: string): Motif {
  if (KNOWN[area]) return KNOWN[area]
  let sum = 0
  for (const character of area) sum += character.charCodeAt(0)
  return ORDER[sum % ORDER.length]
}

interface Neighbourhood {
  area: string
  zone: Zone
  tonight: number
  upcoming: number
}

/** The localities with the most plans coming up, and how many of those are tonight. */
function neighbourhoods(events: EventListItem[], now: Date): Neighbourhood[] {
  const today = bengaluruClock(now)
  const byArea = new Map<string, Neighbourhood>()
  for (const event of events) {
    const day = bengaluruClock(new Date(event.startsAt))
    const entry = byArea.get(event.area) ?? { area: event.area, zone: event.zone, tonight: 0, upcoming: 0 }
    entry.upcoming += 1
    if (day.year === today.year && day.month === today.month && day.day === today.day) entry.tonight += 1
    byArea.set(event.area, entry)
  }
  return [...byArea.values()].sort((a, b) => b.tonight - a.tonight || b.upcoming - a.upcoming || a.area.localeCompare(b.area)).slice(0, MAX_CARDS)
}

const TILTS = ['-rotate-2', 'rotate-[1.5deg]', '-rotate-1', 'rotate-2', '-rotate-[1.5deg]', 'rotate-1']

function Postcard({ place, index, chosen }: { place: Neighbourhood; index: number; chosen: boolean }) {
  const [params] = useSearchParams()
  const count = place.tonight > 0 ? `${place.tonight} tonight` : `${place.upcoming} coming up`
  const search = filtersToParams({ ...filtersFromParams(params), area: chosen ? undefined : place.area }).toString()

  return (
    <li className="w-40 shrink-0 snap-start sm:w-48">
      <Link
        to={{ search: search ? `?${search}` : '', hash: 'events' }}
        replace
        preventScrollReset
        aria-current={chosen ? 'true' : undefined}
        onClick={() => requestAnimationFrame(() => document.getElementById('events')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))}
        className={cn(
          'block rounded-md bg-card p-1.5 text-foreground shadow-card transition-transform duration-300 ease-out-soft hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring',
          TILTS[index % TILTS.length],
          chosen && 'ring-2 ring-primary',
        )}
      >
        <span className="block rounded-sm border-[1.5px] border-dashed border-foreground/25 p-2">
          <span className="relative flex h-24 items-center justify-center rounded-[3px] sm:h-28" style={{ background: `var(--postcard-${(index % 5) + 1})` }}>
            <svg
              viewBox="0 0 60 60"
              className="size-14"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {MOTIFS[motifFor(place.area)].map((d) => (
                <path key={d} d={d} />
              ))}
            </svg>
            <span aria-hidden="true" className="absolute top-1.5 right-1.5 rounded-[2px] border border-foreground/40 px-1.5 py-0.5 text-[0.625rem] font-bold tracking-[0.14em] uppercase">
              {ZONE_LABELS[place.zone]}
            </span>
          </span>
          <span className="mt-2.5 block font-display text-lg leading-tight">{place.area}</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">
            {count}
            <span className="sr-only">
              , {ZONE_LABELS[place.zone]} Bengaluru{chosen ? '. Showing only its events; choose it again to show every area.' : ''}
            </span>
          </span>
        </span>
      </Link>
    </li>
  )
}

/**
 * "Coming up, by neighbourhood": a postcard for each of the busiest areas.
 * Choosing one shows only its events in the feed below. It quietly stays
 * out of the way if there is nothing on, like the hub.
 */
export function NeighbourhoodPostcards() {
  const { data: events, isPending, isError } = useEvents()
  const [params] = useSearchParams()
  const chosenArea = filtersFromParams(params).area
  const [now] = useState(() => new Date())
  const places = useMemo(() => (events ? neighbourhoods(events, now) : []), [events, now])

  if (isPending) {
    return (
      <div role="status" aria-label="Loading neighbourhoods" className="flex gap-4 overflow-hidden">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-48 w-40 shrink-0 rounded-md sm:w-48" />
        ))}
      </div>
    )
  }
  if (isError || places.length < 2) return null

  return (
    <section aria-labelledby="neighbourhoods-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="neighbourhoods-heading" className="text-h2">
          Coming up, by neighbourhood
        </h2>
        <p className="text-sm text-muted-foreground">Pick one to see only its plans</p>
      </div>
      {/* Focusable, so the row can be scrolled with the arrow keys. */}
      <div
        role="region"
        aria-label="Neighbourhoods with plans coming up"
        tabIndex={0}
        className="-mx-5 mt-4 snap-x scroll-px-5 overflow-x-auto px-5 pt-3 pb-5 [scrollbar-width:none] focus-visible:outline-offset-[-4px] sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:px-1"
      >
        <ul className="flex w-max gap-5 lg:w-auto lg:flex-wrap">
          {places.map((place, index) => (
            <Postcard key={place.area} place={place} index={index} chosen={chosenArea === place.area} />
          ))}
        </ul>
      </div>
    </section>
  )
}
