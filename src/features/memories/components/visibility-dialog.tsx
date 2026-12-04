import { Eye } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useSettings, useUpdateSettings } from '@/features/settings/queries'
import type { PreviewAudience } from '@/services'

export const PREVIEW_LABELS: Record<PreviewAudience, string> = {
  card: 'Someone you haven’t met',
  visit_pass: 'A host you’ve asked to join',
  met: 'Someone you’ve met at an event',
  connection: 'A connection',
}

const LAYERS: { who: string; sees: string; preview: PreviewAudience | null }[] = [
  { who: 'Everyone on Kollide', sees: 'Your card. Nothing more.', preview: 'card' },
  { who: 'A host, while your request is open', sees: 'Your Evenings, until their event ends. Then the pass expires.', preview: 'visit_pass' },
  { who: 'People you were checked in with', sees: 'Your Evenings and chapters.', preview: 'met' },
  { who: 'Connections (you both said “meet again”)', sees: 'Everything, including chapters about people.', preview: 'connection' },
]

interface VisibilityDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onPreview: (audience: PreviewAudience) => void
}

/** Who sees what, the two choices that change it, and a way to see your profile as each of them. */
export function VisibilityDialog({ open, onOpenChange, onPreview }: VisibilityDialogProps) {
  const settings = useSettings()
  const update = useUpdateSettings()
  const privacy = settings.data?.privacy
  const save = (patch: { openBook?: boolean; womenSeeMore?: boolean }) =>
    update.mutate(
      { privacy: patch },
      {
        onSuccess: () => toast.success('Saved', { id: 'visibility-saved', duration: 1600 }),
        onError: (error) => toast.error('That didn’t save', { description: error.message }),
      },
    )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-h3">Who sees what</DialogTitle>
          <DialogDescription>
            There are no followers on Kollide, so nobody can ask to see more. People see more of you by spending an evening with you.
          </DialogDescription>
        </DialogHeader>

        <ol className="grid gap-2">
          {LAYERS.map((layer, index) => (
            <li key={layer.who} className="flex items-center gap-3 rounded-2xl bg-background/70 p-3.5">
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-highlight-soft text-sm font-semibold text-highlight-soft-foreground">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold leading-snug">{layer.who}</span>
                <span className="block text-sm text-muted-foreground">{layer.sees}</span>
              </span>
              {layer.preview ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="shrink-0"
                  onClick={() => {
                    onPreview(layer.preview!)
                    onOpenChange(false)
                  }}
                >
                  <Eye aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only">Preview</span>
                  <span className="sr-only"> as {PREVIEW_LABELS[layer.preview].toLowerCase()}</span>
                </Button>
              ) : null}
            </li>
          ))}
        </ol>

        <div className="grid gap-4 border-t border-border pt-5">
          <div className="flex items-start justify-between gap-6">
            <Label htmlFor="open-book" className="grid cursor-pointer gap-1 leading-snug font-normal">
              <span className="text-base font-semibold">Open book</span>
              <span id="open-book-description" className="text-sm leading-normal text-muted-foreground">
                Show your Evenings and chapters to everyone on Kollide, not only people you’ve met.
              </span>
            </Label>
            <Switch
              id="open-book"
              checked={privacy?.openBook ?? false}
              disabled={!privacy}
              onCheckedChange={(value) => save({ openBook: value })}
              aria-describedby="open-book-description"
              className="mt-0.5"
            />
          </div>
          <div className="flex items-start justify-between gap-6">
            <Label htmlFor="women-see-more" className="grid cursor-pointer gap-1 leading-snug font-normal">
              <span className="text-base font-semibold">Women see more</span>
              <span id="women-see-more-description" className="text-sm leading-normal text-muted-foreground">
                Only women see more than your card. Everyone else sees just the card, unless you’re connected.
              </span>
            </Label>
            <Switch
              id="women-see-more"
              checked={privacy?.womenSeeMore ?? false}
              disabled={!privacy}
              onCheckedChange={(value) => save({ womenSeeMore: value })}
              aria-describedby="women-see-more-description"
              className="mt-0.5"
            />
          </div>
          <p className="text-sm text-muted-foreground">
            Each Evening can also be kept to only the people who were there. Change that in its roll.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
