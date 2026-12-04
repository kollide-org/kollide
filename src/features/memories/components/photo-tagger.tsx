import { Plus, X } from 'lucide-react'
import { useState, type MouseEvent } from 'react'

import { PersonAvatar } from '@/components/people/person-avatar'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { NewRollPhoto, PersonPreview } from '@/services'

interface PhotoTaggerProps {
  /** Data URLs, already squared and scaled down. */
  urls: string[]
  /** Who can be tagged: everyone who was there, except you. */
  people: PersonPreview[]
  eventTitle: string
  saving: boolean
  onSave: (photos: NewRollPhoto[]) => void
  onCancel: () => void
}

type Draft = { alt: string; tags: NewRollPhoto['tags'] }

/**
 * Adding photos to a roll, one at a time: tap a face, say who it is. Each
 * person tagged is asked once, when the roll develops, whether their face may
 * show outside it.
 */
export function PhotoTagger({ urls, people, eventTitle, saving, onSave, onCancel }: PhotoTaggerProps) {
  const [index, setIndex] = useState(0)
  const [drafts, setDrafts] = useState<Draft[]>(() => urls.map(() => ({ alt: '', tags: [] })))
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null)
  const draft = drafts[index]
  const last = index === urls.length - 1
  const nameOf = (userId: string) => people.find((person) => person.userId === userId)?.firstName ?? 'Someone'

  const change = (next: Partial<Draft>) => setDrafts((all) => all.map((item, position) => (position === index ? { ...item, ...next } : item)))

  const onTap = (event: MouseEvent<HTMLButtonElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    // A keyboard press has no position, so the spot goes in the middle and can be moved with another tap.
    if (event.detail === 0) return setSpot({ x: 50, y: 45 })
    setSpot({
      x: Math.round(((event.clientX - box.left) / box.width) * 1000) / 10,
      y: Math.round(((event.clientY - box.top) / box.height) * 1000) / 10,
    })
  }

  const tag = (userId: string) => {
    if (!spot) return
    change({ tags: [...draft.tags.filter((existing) => existing.userId !== userId), { userId, ...spot }] })
    setSpot(null)
  }

  const go = (next: number) => {
    setSpot(null)
    setIndex(next)
  }

  const untagged = people.filter((person) => !draft.tags.some((existing) => existing.userId === person.userId))

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onCancel()}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-h4">
            {urls.length > 1 ? `Photo ${index + 1} of ${urls.length}` : 'Add to the roll'}
          </DialogTitle>
          <DialogDescription>Tap a face to say who it is. They’ll be asked before their face shows anywhere outside this roll.</DialogDescription>
        </DialogHeader>

        <div>
          <button
            type="button"
            onClick={onTap}
            aria-label="Tap where a face is to tag someone"
            className="relative block aspect-square w-full cursor-crosshair overflow-hidden rounded-xl bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <img src={urls[index]} alt="" className="size-full object-cover" />
            {draft.tags.map((existing) => (
              <span
                key={existing.userId}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-ink/80 px-2.5 py-1 text-xs font-semibold text-brand-antique shadow-card"
                style={{ left: `${existing.x}%`, top: `${existing.y}%` }}
              >
                {nameOf(existing.userId)}
              </span>
            ))}
            {spot ? (
              <span
                aria-hidden="true"
                className="absolute size-14 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full border-2 border-dashed border-brand-antique bg-brand-antique/15"
                style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
              />
            ) : null}
          </button>

          {spot ? (
            <fieldset className="mt-4">
              <legend className="text-sm font-semibold">Who’s this?</legend>
              {untagged.length > 0 ? (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {untagged.map((person) => (
                    <li key={person.userId}>
                      <Button type="button" variant="outline" size="sm" onClick={() => tag(person.userId)}>
                        <PersonAvatar person={person} className="size-5" />
                        {person.firstName}
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">Everyone who was there is tagged in this one.</p>
              )}
            </fieldset>
          ) : draft.tags.length > 0 ? (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Tagged in this photo">
              {draft.tags.map((existing) => (
                <li key={existing.userId}>
                  <span className="inline-flex items-center gap-1 rounded-full bg-secondary py-1 pr-1 pl-3 text-sm">
                    {nameOf(existing.userId)}
                    <button
                      type="button"
                      onClick={() => change({ tags: draft.tags.filter((other) => other.userId !== existing.userId) })}
                      className="inline-flex size-6 items-center justify-center rounded-full hover:bg-accent"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                      <span className="sr-only">Remove {nameOf(existing.userId)}</span>
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <Plus className="size-4" aria-hidden="true" />
              No one tagged. That’s fine for a photo of the place or the food.
            </p>
          )}

          <div className="mt-5 grid gap-2">
            <Label htmlFor="photo-alt">Describe it, for people using screen readers (optional)</Label>
            <Input
              id="photo-alt"
              value={draft.alt}
              maxLength={160}
              placeholder={`A photo from ${eventTitle}`}
              onChange={(event) => change({ alt: event.target.value })}
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          {index > 0 ? (
            <Button type="button" variant="ghost" onClick={() => go(index - 1)} disabled={saving}>
              Back
            </Button>
          ) : (
            <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>
              Cancel
            </Button>
          )}
          {last ? (
            <Button
              type="button"
              disabled={saving}
              onClick={() => onSave(urls.map((url, position) => ({ url, alt: drafts[position].alt, tags: drafts[position].tags })))}
            >
              {saving ? 'Adding…' : urls.length > 1 ? `Add ${urls.length} photos` : 'Add to the roll'}
            </Button>
          ) : (
            <Button type="button" onClick={() => go(index + 1)}>
              Next photo
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
