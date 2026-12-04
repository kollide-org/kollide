import { ArrowLeft, Flag, UserRound } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { useSession } from '@/app/providers/session-context'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { MemoriesBody, MemoriesLocked, ProfileHero, VisitPassNote } from '@/features/memories/components/memories-profile'
import { useProfileMemories } from '@/features/memories/queries'
import { ProfileCard } from '@/features/profile/components/profile-card'
import { useProfileCard } from '@/features/profile/queries'
import { isServiceError } from '@/services'

const ReportDialog = lazy(() =>
  import('@/features/safety/components/report-dialog').then((module) => ({ default: module.ReportDialog })),
)

/**
 * Another member's profile. Everyone sees the card. Evenings and chapters
 * appear once you've met, as a host while their request is open, or once
 * you're connected; there is nothing to follow and nothing to request.
 */
export function Component() {
  const { userId = '' } = useParams()
  const navigate = useNavigate()
  const { data: card, isPending, isError, error, refetch } = useProfileCard(userId)
  const memories = useProfileMemories(userId)
  const [reporting, setReporting] = useState(false)
  const { session } = useSession()
  const viewerId = session?.user.id
  const locked = memories.data?.access === 'card'

  const cardView = card ? <ProfileCard card={card} className="mx-auto w-full max-w-md" /> : null

  return (
    <div className="mx-auto max-w-4xl">
      <title>{card ? `${card.firstName} · Kollide` : 'Profile · Kollide'}</title>
      <Button variant="ghost" className="-ml-3 mb-4" onClick={() => navigate(-1)}>
        <ArrowLeft aria-hidden="true" />
        Back
      </Button>
      {isPending ? (
        <Skeleton className="h-52 rounded-3xl sm:h-72" />
      ) : isError ? (
        isServiceError(error, 'not_found') ? (
          <EmptyState
            icon={UserRound}
            headingLevel="h1"
            title="This profile isn’t available"
            description="The member may have left Kollide, or the link may be old."
          />
        ) : (
          <ErrorState headingLevel="h1" onRetry={() => void refetch()} />
        )
      ) : (
        <>
          <ProfileHero card={card} memories={memories.data} viewerId={viewerId} />

          <div className="mt-10 grid grid-cols-1 gap-8">
            {memories.isPending ? (
              <Skeleton className="h-40 rounded-3xl" />
            ) : memories.isError ? (
              <>
                <ErrorState onRetry={() => void memories.refetch()} />
                {cardView}
              </>
            ) : locked ? (
              <>
                <MemoriesLocked memories={memories.data} />
                {cardView}
              </>
            ) : (
              <Tabs defaultValue="evenings" className="gap-8">
                <TabsList className="self-start">
                  <TabsTrigger value="evenings">Evenings</TabsTrigger>
                  <TabsTrigger value="card">Card</TabsTrigger>
                </TabsList>
                <TabsContent value="evenings" className="grid min-w-0 grid-cols-1 gap-8">
                  <VisitPassNote memories={memories.data} />
                  <MemoriesBody memories={memories.data} viewerId={viewerId} />
                </TabsContent>
                <TabsContent value="card">{cardView}</TabsContent>
              </Tabs>
            )}
          </div>

          {card.userId !== viewerId ? (
            <Button variant="ghost" size="sm" className="mt-8 text-muted-foreground" onClick={() => setReporting(true)}>
              <Flag aria-hidden="true" />
              Report {card.firstName}
            </Button>
          ) : null}
          {reporting ? (
            <Suspense fallback={null}>
              <ReportDialog subject={{ type: 'user', id: card.userId, name: card.firstName }} open onOpenChange={setReporting} />
            </Suspense>
          ) : null}
        </>
      )}
    </div>
  )
}
