import { Aperture, ChevronRight, Hourglass, ScanFace } from 'lucide-react'

import { AppLink } from '@/components/shared/app-link'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDay, formatTime } from '@/lib/format'
import type { RollSummary } from '@/services'

import { useMyRolls } from '../queries'

interface Nudge {
  roll: RollSummary
  icon: typeof Aperture
  title: string
  body: string
}

/** What a roll needs from you, most pressing first. Rolls that need nothing are left out. */
function nudgeFor(roll: RollSummary): Nudge | null {
  if (roll.askingYou > 0) {
    return {
      roll,
      icon: ScanFace,
      title: `You’re in ${roll.askingYou} photo${roll.askingYou === 1 ? '' : 's'} from ${roll.eventTitle}`,
      body: 'Your face stays blurred on other profiles until you say yes.',
    }
  }
  if (!roll.developed) {
    return {
      roll,
      icon: Hourglass,
      title: `${roll.eventTitle} is developing`,
      body: `Ready ${formatDay(roll.developsAt)} at ${formatTime(roll.developsAt)}. Add your photos before then.`,
    }
  }
  if (!roll.hasEvening && roll.photoCount > 0) {
    return {
      roll,
      icon: Aperture,
      title: `Your roll from ${roll.eventTitle} has developed`,
      body: `${roll.photoCount} photos. Pick the ones to keep as an Evening.`,
    }
  }
  return null
}

/** On your own profile: rolls that are developing, ready to become Evenings, or asking about your face. */
export function YourRolls() {
  const { data: rolls, isPending } = useMyRolls()
  if (isPending) return <Skeleton className="h-24 rounded-2xl" />
  if (!rolls || rolls.length === 0) return null
  const nudges = rolls.map(nudgeFor).filter((nudge): nudge is Nudge => Boolean(nudge))
  const order = (nudge: Nudge) => (nudge.icon === ScanFace ? 0 : nudge.icon === Aperture ? 1 : 2)
  nudges.sort((a, b) => order(a) - order(b))
  const quiet = rolls.filter((roll) => !nudges.some((nudge) => nudge.roll === roll))

  return (
    <section aria-labelledby="rolls-heading" className="rounded-3xl border border-border/70 bg-card p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="rolls-heading" className="text-h4">
          Your Shared Rolls
        </h2>
        <p className="text-sm text-muted-foreground">One roll per event, for the people who were there</p>
      </div>
      {nudges.length > 0 ? (
        <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {nudges.map(({ roll, icon: Icon, title, body }) => (
            <li key={roll.eventId}>
              <AppLink
                to={`/app/rolls/${roll.eventId}`}
                className="group flex h-full items-center gap-3.5 rounded-2xl bg-background/70 p-3 transition-colors hover:bg-accent"
              >
                <span className="relative shrink-0">
                  <img src={roll.coverUrl} alt="" loading="lazy" className="size-14 rounded-xl object-cover" />
                  <span className="absolute -right-1.5 -bottom-1.5 inline-flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-card">
                    <Icon className="size-3.5" aria-hidden="true" />
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold leading-snug">{title}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">{body}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </AppLink>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-muted-foreground">Nothing waiting. Every roll is developed and answered.</p>
      )}
      {quiet.length > 0 ? (
        <details className="group mt-4">
          <summary className="cursor-pointer text-sm font-semibold text-primary">Other rolls ({quiet.length})</summary>
          <ul className="mt-3 flex flex-wrap gap-2">
            {quiet.map((roll) => (
              <li key={roll.eventId}>
                <AppLink to={`/app/rolls/${roll.eventId}`} className="inline-flex rounded-full border border-border px-3 py-1.5 text-sm hover:bg-accent">
                  {roll.eventTitle}
                  <span className="ml-1.5 text-muted-foreground">{roll.photoCount}</span>
                </AppLink>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  )
}
