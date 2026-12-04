import { ArrowLeft, Check, Hourglass, ImagePlus, Lock, ScanFace, Sparkles, Trash2 } from 'lucide-react'
import * as m from 'motion/react-m'
import { useRef, useState, type ChangeEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import { useSession } from '@/app/providers/session-context'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { AppLink } from '@/components/shared/app-link'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { PhotoTagger } from '@/features/memories/components/photo-tagger'
import { useAddRollPhotos, useAnswerTags, useRemoveEvening, useRoll, useSaveEvening } from '@/features/memories/queries'
import { formatDay, formatTime } from '@/lib/format'
import { squareThumbnail } from '@/lib/image'
import { spring } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { isServiceError, type EveningAudience, type Roll, type RollPhotoView, type TagConsent } from '@/services'
import { MAX_CAPTION_LENGTH, MAX_EVENING_PHOTOS } from '@/services/types'

const ROLL_PHOTO_PIXELS = 900
const MAX_UPLOAD = 12

const CONSENT_DOT: Record<TagConsent, { className: string; label: string }> = {
  yes: { className: 'bg-success', label: 'said yes' },
  pending: { className: 'bg-warning', label: 'not answered yet' },
  no: { className: 'bg-muted-foreground', label: 'kept blurred' },
}

/** A photo inside the roll. Everyone here was there, so every face is clear. */
function RollTile({
  photo,
  viewerId,
  selected,
  order,
  onToggle,
}: {
  photo: RollPhotoView
  viewerId?: string
  selected?: boolean
  order?: number
  onToggle?: () => void
}) {
  const body = (
    <>
      <span className="relative block overflow-hidden rounded-[3px] bg-muted">
        <img src={photo.url} alt={photo.alt} loading="lazy" className="aspect-square w-full object-cover" />
        {selected ? (
          <span className="absolute top-2 left-2 inline-flex size-8 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground shadow-card">
            {order}
          </span>
        ) : null}
      </span>
      <span className="mt-2 block px-0.5 text-xs text-muted-foreground">{photo.mine ? 'Yours' : `By ${photo.uploader.firstName}`}</span>
      {photo.tags.length > 0 ? (
        <span className="mt-1 flex flex-wrap gap-x-2.5 gap-y-1 px-0.5 text-xs">
          {photo.tags.map((tag) => (
            <span key={tag.userId} className="inline-flex items-center gap-1">
              <span className={cn('size-1.5 rounded-full', CONSENT_DOT[tag.consent].className)} aria-hidden="true" />
              {tag.userId === viewerId ? 'You' : tag.firstName}
              <span className="sr-only">, {CONSENT_DOT[tag.consent].label}</span>
            </span>
          ))}
        </span>
      ) : null}
    </>
  )
  if (!onToggle) return <div className="rounded-[4px] bg-card p-1.5 pb-2.5 shadow-card">{body}</div>
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={selected}
      className={cn(
        'block w-full rounded-[4px] bg-card p-1.5 pb-2.5 text-left shadow-card transition-transform duration-200 ease-out-soft hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        selected && 'ring-2 ring-primary',
      )}
    >
      {body}
    </button>
  )
}

/** One question per roll: may your face show outside it? */
function ConsentAsk({ roll, viewerId }: { roll: Roll; viewerId: string }) {
  const answer = useAnswerTags(roll.eventId)
  const [answers, setAnswers] = useState<Record<string, 'yes' | 'no'>>({})
  const photos = roll.askingYou
  const send = (all: { photoId: string; answer: 'yes' | 'no' }[]) =>
    answer.mutate(all, {
      onSuccess: () => toast.success('Thanks. Your answers are saved.'),
      onError: (error) => toast.error('That didn’t save', { description: error.message }),
    })
  const answered = photos.filter((photo) => answers[photo.id]).length

  return (
    <section aria-labelledby="consent-heading" className="rounded-3xl border border-primary/30 bg-primary-soft/40 p-5 sm:p-7">
      <div className="flex items-start gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <ScanFace className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h2 id="consent-heading" className="text-h3">
            You’re in {photos.length} photo{photos.length === 1 ? '' : 's'}
          </h2>
          <p className="mt-1 text-muted-foreground">
            Can your face show when someone puts these on their profile? Until you say yes it’s softly blurred there. Here in the roll, the people
            who were there always see it.
          </p>
        </div>
      </div>
      <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map((photo) => {
          const mine = photo.tags.find((tag) => tag.userId === viewerId)
          const choice = answers[photo.id]
          return (
            <li key={photo.id} className="rounded-[4px] bg-card p-1.5 shadow-card">
              <span className="relative block overflow-hidden rounded-[3px]">
                <img src={photo.url} alt={photo.alt} loading="lazy" className="aspect-square w-full object-cover" />
                {mine ? (
                  <span
                    aria-hidden="true"
                    className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-brand-antique shadow-[0_0_0_999px_rgb(0_0_0/0.25)]"
                    style={{ left: `${mine.x}%`, top: `${mine.y}%`, width: `${mine.r * 2.6}%`, height: `${mine.r * 3}%` }}
                  />
                ) : null}
              </span>
              <p className="mt-1.5 px-0.5 text-xs text-muted-foreground">Added by {photo.uploader.firstName}</p>
              <div className="mt-2 grid grid-cols-2 gap-1.5" role="group" aria-label={`Photo by ${photo.uploader.firstName}`}>
                <Button
                  size="sm"
                  variant={choice === 'yes' ? 'default' : 'outline'}
                  aria-pressed={choice === 'yes'}
                  onClick={() => setAnswers((all) => ({ ...all, [photo.id]: 'yes' }))}
                >
                  Show me
                </Button>
                <Button
                  size="sm"
                  variant={choice === 'no' ? 'secondary' : 'outline'}
                  aria-pressed={choice === 'no'}
                  onClick={() => setAnswers((all) => ({ ...all, [photo.id]: 'no' }))}
                >
                  Blur me
                </Button>
              </div>
            </li>
          )
        })}
      </ul>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button
          disabled={answer.isPending || answered === 0}
          onClick={() => send(Object.entries(answers).map(([photoId, choice]) => ({ photoId, answer: choice })))}
        >
          Save {answered > 0 ? `${answered} answer${answered === 1 ? '' : 's'}` : 'my answers'}
        </Button>
        <Button variant="ghost" disabled={answer.isPending} onClick={() => send(photos.map((photo) => ({ photoId: photo.id, answer: 'yes' })))}>
          Yes to all
        </Button>
      </div>
    </section>
  )
}

/** Picking photos from the roll to keep as your Evening. */
function EveningEditor({ roll, selected, onDone }: { roll: Roll; selected: string[]; onDone: () => void }) {
  const save = useSaveEvening()
  const remove = useRemoveEvening()
  const [caption, setCaption] = useState(roll.myEvening?.caption ?? '')
  const [audience, setAudience] = useState<EveningAudience>(roll.myEvening?.audience ?? 'profile')
  const busy = save.isPending || remove.isPending

  const submit = () =>
    save.mutate(
      { eventId: roll.eventId, photoIds: selected, caption, audience },
      {
        onSuccess: () => {
          toast.success(roll.myEvening ? 'Your Evening is updated' : 'Your Evening is on your profile')
          onDone()
        },
        onError: (error) => toast.error('That didn’t save', { description: error.message }),
      },
    )

  return (
    <m.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring.gentle}
      aria-labelledby="evening-editor-heading"
      className="rounded-3xl border border-border/70 bg-card p-5 shadow-card sm:p-6"
    >
      <h2 id="evening-editor-heading" className="text-h4">
        {roll.myEvening ? 'Your Evening' : 'Make it an Evening'}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Pick up to {MAX_EVENING_PHOTOS} photos below, in the order you want them. {selected.length} chosen.
      </p>
      <div className="mt-4 grid gap-2">
        <Label htmlFor="evening-caption">A line about it (optional)</Label>
        <Textarea
          id="evening-caption"
          value={caption}
          maxLength={MAX_CAPTION_LENGTH}
          rows={2}
          placeholder="We came fourth. We were robbed."
          onChange={(event) => setCaption(event.target.value)}
        />
        <p className="text-right text-xs text-muted-foreground">
          {caption.length}/{MAX_CAPTION_LENGTH}
        </p>
      </div>
      <fieldset className="mt-2">
        <legend className="text-sm font-semibold">Who can see it</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {(
            [
              ['profile', 'Anyone who can see my Evenings', 'People you’ve met, connections, and hosts with a visit pass.'],
              ['only_there', 'Only people who were there', 'Everyone else won’t know it exists.'],
            ] as const
          ).map(([value, title, hint]) => (
            <label
              key={value}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition-colors',
                audience === value ? 'border-primary bg-primary-soft/40' : 'border-border hover:bg-accent',
              )}
            >
              <input
                type="radio"
                name="evening-audience"
                value={value}
                checked={audience === value}
                onChange={() => setAudience(value)}
                className="mt-1 accent-[var(--primary)]"
              />
              <span>
                <span className="block font-semibold leading-snug">{title}</span>
                <span className="block text-sm text-muted-foreground">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button disabled={busy || selected.length === 0} onClick={submit}>
          <Sparkles aria-hidden="true" />
          {roll.myEvening ? 'Save changes' : 'Put it on my profile'}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onDone}>
          Cancel
        </Button>
        {roll.myEvening ? (
          <Button
            variant="ghost"
            className="ml-auto text-destructive-strong"
            disabled={busy}
            onClick={() =>
              remove.mutate(roll.eventId, {
                onSuccess: () => {
                  toast.success('Your Evening is off your profile. The roll keeps its photos.')
                  onDone()
                },
              })
            }
          >
            <Trash2 aria-hidden="true" />
            Take it down
          </Button>
        ) : null}
      </div>
    </m.section>
  )
}

/** The frames still in the canister: other people's photos, not visible until the morning after. */
function Developing({ count }: { count: number }) {
  if (count === 0) return null
  return (
    <>
      {Array.from({ length: Math.min(count, 9) }, (_, index) => (
        <li key={index} className="rounded-[4px] bg-card p-1.5 pb-2.5 shadow-card">
          <span className="relative flex aspect-square items-center justify-center overflow-hidden rounded-[3px] bg-linear-to-br from-brand-ink via-[#4c2a3b] to-brand-cherry">
            <span className="absolute inset-0 animate-pulse bg-brand-antique/5" aria-hidden="true" />
            <Hourglass className="size-6 text-brand-antique/70" aria-hidden="true" />
          </span>
          <span className="mt-2 block px-0.5 text-xs text-muted-foreground">Developing</span>
        </li>
      ))}
    </>
  )
}

/** One event's Shared Roll. Everyone checked in, and the host, add photos; it develops the next morning. */
export function Component() {
  const { eventId = '' } = useParams()
  const navigate = useNavigate()
  const { session } = useSession()
  const viewerId = session!.user.id
  const { data: roll, isPending, isError, error, refetch } = useRoll(eventId)
  const add = useAddRollPhotos(eventId)
  const inputRef = useRef<HTMLInputElement>(null)
  const [preparing, setPreparing] = useState(false)
  const [uploads, setUploads] = useState<string[] | null>(null)
  const [editing, setEditing] = useState(false)
  const [selected, setSelected] = useState<string[]>([])

  const onFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])].filter((file) => file.type.startsWith('image/')).slice(0, MAX_UPLOAD)
    event.target.value = ''
    if (files.length === 0) return
    setPreparing(true)
    try {
      const urls = await Promise.all(
        files.map(async (file) => {
          const objectUrl = URL.createObjectURL(file)
          try {
            return await squareThumbnail(objectUrl, ROLL_PHOTO_PIXELS)
          } finally {
            URL.revokeObjectURL(objectUrl)
          }
        }),
      )
      setUploads(urls)
    } catch (problem) {
      toast.error('That photo couldn’t be read', { description: problem instanceof Error ? problem.message : undefined })
    } finally {
      setPreparing(false)
    }
  }

  const startEditing = () => {
    setSelected(roll?.myEvening?.photoIds ?? [])
    setEditing(true)
  }
  const toggle = (photoId: string) =>
    setSelected((current) =>
      current.includes(photoId) ? current.filter((id) => id !== photoId) : current.length >= MAX_EVENING_PHOTOS ? current : [...current, photoId],
    )

  if (isPending) {
    return (
      <div className="grid gap-6">
        <Skeleton className="h-28 rounded-3xl" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="aspect-square rounded-sm" />
          ))}
        </div>
      </div>
    )
  }
  if (isError) {
    return isServiceError(error, 'forbidden') ? (
      <EmptyState
        icon={Lock}
        headingLevel="h1"
        title="This roll is for the people who were there"
        description="Only guests who were checked in, and the host, can open an event’s Shared Roll."
      />
    ) : isServiceError(error, 'not_found') ? (
      <EmptyState icon={Lock} headingLevel="h1" title="We couldn’t find that roll" description="The link may be old." />
    ) : (
      <ErrorState headingLevel="h1" onRetry={() => void refetch()} />
    )
  }

  const others = roll.people.filter((person) => person.userId !== viewerId)
  const stillDeveloping = roll.developed ? 0 : roll.photoCount - roll.photos.length

  return (
    <div className="grid gap-8">
      <title>{`${roll.eventTitle} · Shared Roll · Kollide`}</title>
      <div>
        <Button variant="ghost" className="-ml-3 mb-4" onClick={() => navigate(-1)}>
          <ArrowLeft aria-hidden="true" />
          Back
        </Button>
        <header className="relative overflow-hidden rounded-3xl bg-brand-ink p-6 text-brand-antique shadow-card sm:p-8">
          <img src={roll.coverUrl} alt="" className="absolute inset-0 size-full object-cover opacity-40" />
          <div className="relative">
            <p className="eyebrow text-brand-antique/80">Shared Roll</p>
            <h1 className="mt-2 text-h1">{roll.eventTitle}</h1>
            <p className="mt-2 text-brand-antique/85">
              {roll.area} · {formatDay(roll.startsAt)} · {roll.people.length} people
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {roll.developed ? (
                <Badge className="bg-brand-antique text-brand-ink">
                  <Check aria-hidden="true" />
                  Developed · {roll.photoCount} photos
                </Badge>
              ) : (
                <Badge className="bg-brand-antique text-brand-ink">
                  <Hourglass aria-hidden="true" />
                  Developing · ready {formatDay(roll.developsAt)}, {formatTime(roll.developsAt)}
                </Badge>
              )}
              {roll.myEvening ? (
                <Badge variant="soft">
                  <Sparkles aria-hidden="true" />
                  On your profile
                </Badge>
              ) : null}
            </div>
          </div>
        </header>
      </div>

      {roll.askingYou.length > 0 ? <ConsentAsk roll={roll} viewerId={viewerId} /> : null}

      <div className="flex flex-wrap items-center gap-3">
        <input ref={inputRef} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => void onFiles(event)} />
        <Button variant={roll.developed ? 'outline' : 'default'} disabled={preparing} onClick={() => inputRef.current?.click()}>
          <ImagePlus aria-hidden="true" />
          {preparing ? 'Preparing…' : 'Add photos'}
        </Button>
        {roll.developed && roll.canMakeEvening && !editing && roll.photoCount > 0 ? (
          <Button onClick={startEditing}>
            <Sparkles aria-hidden="true" />
            {roll.myEvening ? 'Edit my Evening' : 'Make it an Evening'}
          </Button>
        ) : null}
        {roll.myEvening && !editing ? (
          <Button variant="ghost" asChild>
            <AppLink to="/app/profile">See it on your profile</AppLink>
          </Button>
        ) : null}
      </div>

      {!roll.developed ? (
        <p className="-mt-4 max-w-2xl text-muted-foreground">
          Like film, the roll develops the morning after. Until then you see only your own photos. Then everyone who was there sees them all, and
          picks their favourites for their own Evening.
        </p>
      ) : null}

      {editing ? <EveningEditor roll={roll} selected={selected} onDone={() => setEditing(false)} /> : null}

      {roll.photos.length === 0 && stillDeveloping === 0 ? (
        <EmptyState
          icon={ImagePlus}
          title="No photos yet"
          description="Be the first to add one. Everyone who was there can add to this roll."
        />
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {roll.photos.map((photo) => (
            <li key={photo.id}>
              <RollTile
                photo={photo}
                viewerId={viewerId}
                selected={editing && selected.includes(photo.id)}
                order={selected.indexOf(photo.id) + 1}
                onToggle={editing ? () => toggle(photo.id) : undefined}
              />
            </li>
          ))}
          <Developing count={stillDeveloping} />
        </ul>
      )}

      {uploads ? (
        <PhotoTagger
          urls={uploads}
          people={others}
          eventTitle={roll.eventTitle}
          saving={add.isPending}
          onCancel={() => setUploads(null)}
          onSave={(photos) =>
            add.mutate(photos, {
              onSuccess: (added) => {
                setUploads(null)
                toast.success(added.length === 1 ? 'Added to the roll' : `${added.length} photos added to the roll`, {
                  description: roll.developed ? undefined : 'Everyone else sees them when the roll develops.',
                })
              },
              onError: (problem) => toast.error('That didn’t upload', { description: problem.message }),
            })
          }
        />
      ) : null}
    </div>
  )
}
