import { BadgeCheck, Camera, Clock, Eye, EyeOff, Lightbulb, LogOut, Pencil, X } from 'lucide-react'
import { useRef, useState, type ChangeEvent, type ReactNode } from 'react'

import { useSession } from '@/app/providers/session-context'
import { ErrorState } from '@/components/shared/error-state'
import { AppLink } from '@/components/shared/app-link'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { MemoriesBody, MemoriesLocked, ProfileHero } from '@/features/memories/components/memories-profile'
import { PREVIEW_LABELS, VisibilityDialog } from '@/features/memories/components/visibility-dialog'
import { YourRolls } from '@/features/memories/components/your-rolls'
import { useProfileMemories } from '@/features/memories/queries'
import { useSubmitSelfie } from '@/features/onboarding/hooks'
import { ProfileCard } from '@/features/profile/components/profile-card'
import { AccountStanding } from '@/features/profile/components/account-standing'
import { AppealDialog } from '@/features/profile/components/appeal-dialog'
import { useMyTips, useProfileCard } from '@/features/profile/queries'
import type { PreviewAudience, ProfileCard as ProfileCardData } from '@/services'

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border/70 bg-card p-6 shadow-card">
      <h2 className="text-h4">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  )
}

function Verification({ card }: { card: ProfileCardData }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const submit = useSubmitSelfie(card.userId)
  const status = submit.isPending ? 'pending' : card.verification.status

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const hasFile = Boolean(event.target.files?.[0])
    event.target.value = ''
    // The selfie itself is only for the check, so the mock service does not need the image.
    if (hasFile) submit.mutate()
  }

  if (status === 'verified') {
    return (
      <Panel title="Verification">
        <p className="inline-flex items-center gap-2 rounded-full bg-primary px-3.5 py-1.5 text-sm font-semibold text-primary-foreground">
          <BadgeCheck className="size-4.5" aria-hidden="true" />
          Verified
        </p>
        <p className="mt-3 text-muted-foreground">Hosts see this badge on every request you send.</p>
      </Panel>
    )
  }

  if (status === 'pending') {
    return (
      <Panel title="Verification">
        <p className="inline-flex items-center gap-2 rounded-full bg-warning-soft px-3.5 py-1.5 text-sm font-semibold text-warning-strong">
          <Clock className="size-4" aria-hidden="true" />
          Pending review
        </p>
        <p className="mt-3 text-muted-foreground">
          Your selfie is with our team. The verified badge appears on your profile as soon as it’s checked.
        </p>
      </Panel>
    )
  }

  return (
    <Panel title="Get verified">
      <p className="text-muted-foreground">
        {status === 'rejected'
          ? 'We couldn’t match your last selfie to your photos. Try again in good light, facing the camera.'
          : 'Take a quick selfie and we’ll check it matches your photos. Verified members are approved more often.'}
      </p>
      <input ref={inputRef} type="file" accept="image/*" capture="user" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onFile} />
      <Button variant="soft" className="mt-5" onClick={() => inputRef.current?.click()}>
        <Camera aria-hidden="true" />
        Take a selfie
      </Button>
      {submit.isError ? (
        <p role="alert" className="mt-3 text-sm text-destructive-strong">
          That didn’t send. Please try again.
        </p>
      ) : null}
    </Panel>
  )
}

/** "Shows up: X of Y", explained. It is worked out from check-ins, never typed in. */
function Reliability({ card }: { card: ProfileCardData }) {
  const { reliability, eventsAttended } = card.reputation
  return (
    <Panel title="Showing up">
      {reliability ? (
        <p className="font-display text-h2">
          {reliability.showedUp} of {reliability.outOf}
        </p>
      ) : (
        <p className="font-display text-h3">New to Kollide</p>
      )}
      <p className="mt-2 text-muted-foreground">
        {reliability
          ? `You came to ${reliability.showedUp} of the ${reliability.outOf} events you had a place at. `
          : `Your score appears once you’ve been to a few events. You’ve been to ${eventsAttended} so far. `}
        Giving up a place in advance never counts against you.
      </p>
    </Panel>
  )
}

/** Gentle, anonymous tips. Only you see them, and you can ask us to look again. */
function Tips() {
  const tips = useMyTips()
  const [appealing, setAppealing] = useState<string | null>(null)
  if (!tips.data || tips.data.length === 0) return null
  return (
    <Panel title="Something to try">
      <ul className="grid gap-4">
        {tips.data.map((tip) => (
          <li key={tip.category} className="rounded-2xl bg-highlight-soft p-4 text-highlight-soft-foreground">
            <p className="flex items-start gap-2.5">
              <Lightbulb className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              {tip.message}
            </p>
            {tip.appeal?.status === 'under_review' ? (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1 text-sm font-semibold text-foreground">
                <Clock className="size-4" aria-hidden="true" />
                Under review
              </p>
            ) : (
              <Button variant="link" className="mt-2 h-auto text-left whitespace-normal text-highlight-soft-foreground underline" onClick={() => setAppealing(tip.category)}>
                Doesn’t sound right? Ask us to look again
              </Button>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
        <EyeOff className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Only you see this. It appears when several people said the same thing, at more than one event, and never says who.
      </p>
      {appealing ? <AppealDialog about="tip" reference={appealing} open onOpenChange={(open) => !open && setAppealing(null)} /> : null}
    </Panel>
  )
}

/** Shown while you look at your own profile as someone else would. */
function PreviewBanner({ audience, onStop }: { audience: PreviewAudience; onStop: () => void }) {
  return (
    <div role="status" className="sticky top-20 z-20 mb-4 flex items-center gap-3 rounded-2xl bg-brand-ink px-4 py-3 text-brand-antique shadow-lift">
      <Eye className="size-5 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm">
        Previewing as <span className="font-semibold">{PREVIEW_LABELS[audience].toLowerCase()}</span>
      </p>
      <Button variant="secondary" size="sm" onClick={onStop}>
        <X aria-hidden="true" />
        Stop preview
      </Button>
    </div>
  )
}

/** Your own profile: your Evenings first, then the card as hosts see it and the details only you can see. */
export function Component() {
  const { session, signOut } = useSession()
  const userId = session!.user.id
  const { data: card, isPending, isError, refetch } = useProfileCard(userId)
  const [preview, setPreview] = useState<PreviewAudience | null>(null)
  const [visibilityOpen, setVisibilityOpen] = useState(false)
  const memories = useProfileMemories(userId, preview ?? undefined)
  const standing = card?.onHold ? 'on_hold' : session!.user.status

  const actions = preview ? null : (
    <>
      <Button variant="secondary" size="sm" className="bg-card/85 backdrop-blur-sm" onClick={() => setVisibilityOpen(true)}>
        <Eye aria-hidden="true" />
        Who sees what
      </Button>
      <Button variant="secondary" size="sm" className="bg-card/85 backdrop-blur-sm" asChild>
        <AppLink to="/app/profile/edit">
          <Pencil aria-hidden="true" />
          Edit profile
        </AppLink>
      </Button>
    </>
  )

  return (
    <>
      <title>Your profile · Kollide</title>

      {standing === 'on_hold' || standing === 'suspended' ? (
        <div className="mb-8">
          <AccountStanding status={standing} />
        </div>
      ) : null}

      {preview ? <PreviewBanner audience={preview} onStop={() => setPreview(null)} /> : null}

      {isPending ? (
        <Skeleton className="h-52 rounded-3xl sm:h-72" />
      ) : isError ? (
        <ErrorState headingLevel="h1" onRetry={() => void refetch()} />
      ) : (
        <ProfileHero card={card} memories={memories.data} viewerId={userId} actions={actions} />
      )}

      <Tabs defaultValue="evenings" className="mt-10 gap-8">
        <TabsList className="self-start">
          <TabsTrigger value="evenings">Evenings</TabsTrigger>
          <TabsTrigger value="card">Your card</TabsTrigger>
        </TabsList>

        <TabsContent value="evenings" className="grid min-w-0 grid-cols-1 gap-10">
          {preview ? null : <YourRolls />}
          {memories.isPending ? (
            <div role="status" aria-label="Loading your Evenings" className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {Array.from({ length: 3 }, (_, index) => (
                <Skeleton key={index} className="aspect-[4/5] rounded-sm" />
              ))}
            </div>
          ) : memories.isError ? (
            <ErrorState onRetry={() => void memories.refetch()} />
          ) : memories.data.access === 'card' ? (
            <MemoriesLocked memories={memories.data} />
          ) : (
            <MemoriesBody memories={memories.data} viewerId={userId} own={!preview} />
          )}
        </TabsContent>

        <TabsContent value="card">
          <p className="mb-6 max-w-2xl text-lead text-muted-foreground">This is the card hosts and squads see when you ask to join. Everyone on Kollide can see it.</p>
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-14">
            {isPending ? (
              <Skeleton className="aspect-[4/7] w-full rounded-3xl" />
            ) : isError ? (
              <ErrorState onRetry={() => void refetch()} />
            ) : (
              <ProfileCard card={card} own />
            )}

            <div className="grid gap-5 lg:sticky lg:top-28">
              {card ? <Reliability card={card} /> : <Skeleton className="h-36 rounded-2xl" />}
              <Tips />
              {card ? <Verification card={card} /> : <Skeleton className="h-44 rounded-2xl" />}

              <Panel title="Only you can see this">
                <dl className="grid gap-3">
                  <div>
                    <dt className="text-sm text-muted-foreground">Email</dt>
                    <dd className="font-medium break-all">{session?.user.email}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-muted-foreground">Mobile number</dt>
                    <dd className="font-medium">{session?.user.phone ?? 'Not added'}</dd>
                  </div>
                </dl>
                <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
                  <EyeOff className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  Your last name, phone number, email and date of birth are never shown to other members.
                </p>
              </Panel>

              <Button variant="ghost" className="justify-self-start" onClick={() => void signOut()}>
                <LogOut aria-hidden="true" />
                Sign out
              </Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <VisibilityDialog open={visibilityOpen} onOpenChange={setVisibilityOpen} onPreview={setPreview} />
    </>
  )
}
