import { BadgeCheck, Camera, Clock, Lock, MapPin, Ticket, type LucideIcon } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { formatDay } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Evening, ProfileCard, ProfileMemories } from '@/services'

import { ChapterStamps } from './chapter-stamps'
import { EveningDialog } from './evening-dialog'
import { DAY_PART_TINT, EveningPolaroids } from './evening-polaroids'
import { ConsentPhoto } from './consent-photo'
import { TrustStrip } from './trust-strip'

interface HeroProps {
  card: ProfileCard
  memories: ProfileMemories | undefined
  viewerId?: string
  /** Buttons for the top right, such as "Edit profile". */
  actions?: ReactNode
}

/**
 * The top of a profile: the latest Evening as a cover, tinted by the light it
 * happened in, the name large, and the trust strip where follower counts
 * would be.
 */
export function ProfileHero({ card, memories, viewerId, actions }: HeroProps) {
  const latest = memories?.evenings[0]
  // A strip of frames from the latest Evenings, like the end of a film roll.
  const frames = (memories?.evenings ?? []).slice(0, 5).flatMap((evening) => (evening.photos[0] ? [evening.photos[0]] : []))
  const main = [...card.photos].sort((a, b) => a.position - b.position)[0]
  const verified = card.verification.status === 'verified'

  return (
    <header>
      <div className="relative h-52 overflow-hidden rounded-3xl bg-muted shadow-card sm:h-72">
        {frames.length > 0 ? (
          <div aria-hidden="true" className="absolute inset-0 flex gap-1.5 bg-brand-ink p-1.5">
            {frames.map((photo, index) => (
              <ConsentPhoto
                key={photo.id}
                photo={photo}
                viewerId={viewerId}
                eager={index < 2}
                decorative
                className={cn('aspect-square h-full shrink-0 rounded-sm', index >= 2 && 'hidden sm:block')}
              />
            ))}
          </div>
        ) : main ? (
          <img src={main.url} alt="" className="absolute inset-0 size-full scale-110 object-cover blur-md" />
        ) : null}
        {latest ? <span aria-hidden="true" className="absolute inset-0 mix-blend-soft-light" style={{ background: DAY_PART_TINT[latest.dayPart] }} /> : null}
        <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-brand-ink/80 via-brand-ink/20 to-transparent" />
        {latest ? (
          <p className="absolute top-4 left-4 hidden rounded-full bg-brand-ink/55 px-3 py-1 text-xs font-semibold text-brand-antique backdrop-blur-sm sm:block">
            Latest: {latest.title}
          </p>
        ) : null}
        {actions ? <div className="absolute top-3 right-3 flex flex-wrap justify-end gap-2">{actions}</div> : null}
        <div className="absolute inset-x-0 bottom-0 flex items-end gap-4 p-5 text-brand-antique sm:p-7">
          {main ? (
            <img
              src={main.url}
              alt=""
              className="size-20 shrink-0 rounded-full border-4 border-brand-antique/90 object-cover shadow-lift sm:size-28"
            />
          ) : null}
          <div className="min-w-0 pb-1">
            <h1 className="flex items-center gap-2 font-display text-h1 leading-none">
              <span className="truncate">{card.firstName}</span>
              {verified ? (
                <span className="inline-flex">
                  <BadgeCheck className="size-7" aria-hidden="true" />
                  <span className="sr-only">Verified</span>
                </span>
              ) : null}
            </h1>
            <p className="mt-2 flex items-center gap-1.5 text-brand-antique/90">
              {card.age} · <MapPin className="size-4" aria-hidden="true" /> {card.area}
            </p>
          </div>
        </div>
      </div>
      {memories ? <TrustStrip trust={memories.trust} className="-mt-5 mx-3 sm:mx-8" /> : null}
    </header>
  )
}

function Note({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-dashed border-foreground/20 bg-card/60 p-6 text-center sm:p-8">
      <span className="mx-auto inline-flex size-12 items-center justify-center rounded-full bg-highlight-soft text-highlight-soft-foreground">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-h3">{title}</h2>
      <div className="mx-auto mt-2 max-w-md text-muted-foreground">{children}</div>
    </section>
  )
}

/** No followers, so nothing to request: you see more of someone by spending an evening with them. */
export function MemoriesLocked({ memories }: { memories: ProfileMemories }) {
  const count = memories.hiddenEvenings
  const evenings = count === 1 ? 'one Evening' : `${count} Evenings`
  if (memories.lockedReason === 'women_see_more') {
    return (
      <Note icon={Lock} title={`${memories.firstName} shares more with women`}>
        <p>
          {memories.firstName} has chosen to show {count > 0 ? `their ${evenings}` : 'their Evenings'} only to women, and to people they’re connected
          with. Everyone else sees the card below.
        </p>
      </Note>
    )
  }
  return (
    <Note icon={Ticket} title={count > 0 ? `${memories.firstName} has ${evenings}` : 'No Evenings to show yet'}>
      <p>
        There are no followers on Kollide. You’ll see {memories.firstName}’s Evenings once you’ve been checked in at the same event, and their
        chapters about people once you’ve both said you’d meet again.
      </p>
    </Note>
  )
}

export function VisitPassNote({ memories }: { memories: ProfileMemories }) {
  if (!memories.visitPass) return null
  return (
    <p className="flex items-start gap-3 rounded-2xl bg-highlight-soft p-4 text-sm text-highlight-soft-foreground">
      <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>
        <span className="font-semibold">Visit pass.</span> You can see {memories.firstName}’s Evenings because they’ve asked to come to{' '}
        {memories.visitPass.eventTitle}. The pass ends on {formatDay(memories.visitPass.endsAt)}, when the event does.
      </span>
    </p>
  )
}

interface BodyProps {
  memories: ProfileMemories
  viewerId?: string
  own?: boolean
}

/** Chapters, then the Evenings themselves. */
export function MemoriesBody({ memories, viewerId, own = false }: BodyProps) {
  const [chapterId, setChapterId] = useState<string | null>(null)
  const [open, setOpen] = useState<Evening | null>(null)
  const chapter = memories.chapters.find((candidate) => candidate.id === chapterId) ?? null
  const shown = useMemo(
    () => (chapter ? memories.evenings.filter((evening) => chapter.eveningIds.includes(evening.id)) : memories.evenings),
    [chapter, memories.evenings],
  )

  if (memories.evenings.length === 0) {
    return own ? (
      <Note icon={Camera} title="Your first Evening is one event away">
        <p>After an event, everyone adds photos to its Shared Roll. It develops the next morning, and you pick the shots you want to keep here.</p>
      </Note>
    ) : (
      <Note icon={Camera} title={`${memories.firstName} hasn’t shared an Evening yet`}>
        <p>Evenings are photos from events they were checked in at.{memories.hiddenEvenings > 0 ? ' Some are kept to the people who were there.' : ''}</p>
      </Note>
    )
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-8">
      <ChapterStamps chapters={memories.chapters} chosen={chapterId} onChoose={setChapterId} />
      <section aria-labelledby="evenings-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="evenings-heading" className="text-h3">
            {chapter ? chapter.title : 'Evenings'}
          </h2>
          {chapter ? (
            <Button variant="link" onClick={() => setChapterId(null)}>
              Show every Evening
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">Only from events {own ? 'you were' : `${memories.firstName} was`} checked in at</p>
          )}
        </div>
        <div className="mt-4">
          <EveningPolaroids evenings={shown} viewerId={viewerId} onOpen={setOpen} />
        </div>
        {memories.hiddenEvenings > 0 && !own ? (
          <p className="mt-6 text-sm text-muted-foreground">
            {memories.hiddenEvenings === 1 ? 'One more Evening is' : `${memories.hiddenEvenings} more Evenings are`} kept to the people who were there.
          </p>
        ) : null}
      </section>
      {open ? <EveningDialog evening={open} viewerId={viewerId} own={own} onOpenChange={(next) => !next && setOpen(null)} /> : null}
    </div>
  )
}
