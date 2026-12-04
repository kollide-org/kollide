import { CalendarRange, HeartHandshake, MapPin, Shapes, type LucideIcon } from 'lucide-react'

import { cn } from '@/lib/utils'
import type { Chapter, ChapterKind } from '@/services'

const KIND: Record<ChapterKind, { icon: LucideIcon; label: string }> = {
  neighbourhood: { icon: MapPin, label: 'Neighbourhood' },
  kind: { icon: Shapes, label: 'Kind of evening' },
  season: { icon: CalendarRange, label: 'Season' },
  people: { icon: HeartHandshake, label: 'People' },
}

const TILTS = ['-rotate-2', 'rotate-[1.5deg]', '-rotate-1', 'rotate-2', '-rotate-[1.5deg]', 'rotate-1']

interface ChapterStampsProps {
  chapters: Chapter[]
  chosen: string | null
  onChoose: (chapterId: string | null) => void
}

/**
 * Chapters, as passport stamps in a sideways row. Nobody makes them: they
 * form once a few Evenings share a neighbourhood, a kind, a season or a
 * person. Choosing one shows only its Evenings.
 */
export function ChapterStamps({ chapters, chosen, onChoose }: ChapterStampsProps) {
  if (chapters.length === 0) return null
  return (
    <section aria-labelledby="chapters-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="chapters-heading" className="text-h3">
          Chapters
        </h2>
        <p className="text-sm text-muted-foreground">They form by themselves. Pick one to see its Evenings.</p>
      </div>
      <div
        role="region"
        aria-label="Chapters"
        tabIndex={0}
        className="-mx-5 mt-3 snap-x scroll-px-5 overflow-x-auto px-5 pt-3 pb-5 [scrollbar-width:none] focus-visible:outline-offset-[-4px] sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:px-1"
      >
        <ul className="flex w-max gap-4">
          {chapters.map((chapter, index) => {
            const { icon: Icon, label } = KIND[chapter.kind]
            const active = chosen === chapter.id
            return (
              <li key={chapter.id} className="snap-start">
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChoose(active ? null : chapter.id)}
                  className={cn(
                    'group block w-36 rounded-xl bg-card p-1.5 text-left shadow-card transition-transform duration-300 ease-out-soft hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:w-40',
                    TILTS[index % TILTS.length],
                    active && 'ring-2 ring-primary',
                  )}
                >
                  <span className="block rounded-lg border-2 border-double border-primary/45 p-2">
                    <span className="relative mx-auto block size-20">
                      <span className="block size-full overflow-hidden rounded-full border-2 border-dashed border-primary/40 bg-muted p-1">
                        {chapter.person?.photoUrl || chapter.coverUrl ? (
                          <img
                            src={chapter.person?.photoUrl ?? chapter.coverUrl ?? ''}
                            alt=""
                            loading="lazy"
                            className={cn('size-full rounded-full object-cover', !active && 'sepia-35 saturate-75')}
                          />
                        ) : null}
                      </span>
                      <span className="absolute right-0 bottom-0 inline-flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-card">
                        <Icon className="size-3.5" aria-hidden="true" />
                      </span>
                    </span>
                    <span className="mt-2.5 block text-center font-display text-lg leading-tight text-balance">{chapter.title}</span>
                    <span className="mt-1 block text-center text-xs text-muted-foreground">
                      <span className="sr-only">{label}, </span>
                      {chapter.subtitle}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
