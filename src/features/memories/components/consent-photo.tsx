import { cn } from '@/lib/utils'
import type { ShownPhoto } from '@/services'

interface ConsentPhotoProps {
  photo: ShownPhoto
  /** The signed-in member, so their own blurred face can say it is waiting for them. */
  viewerId?: string
  /** Show a small label on each blurred face. For large views only. */
  labelled?: boolean
  eager?: boolean
  /** Inside a control that already says what it is, the photo needs no description of its own. */
  decorative?: boolean
  className?: string
}

/**
 * A photo as a profile shows it. Everyone in it who hasn't said yes yet is
 * softly blurred, and stays that way if they say no. The clear photo only
 * exists inside the event's Shared Roll, for the people who were there.
 */
export function ConsentPhoto({ photo, viewerId, labelled = false, eager = false, decorative = false, className }: ConsentPhotoProps) {
  const blurred = photo.faces.filter((face) => !face.clear)
  return (
    <div className={cn('relative aspect-square overflow-hidden bg-muted', className)}>
      <img src={photo.url} alt={decorative ? '' : photo.alt} loading={eager ? 'eager' : 'lazy'} decoding="async" className="size-full object-cover" />
      {blurred.map((face) => {
        const mine = face.userId === viewerId
        return (
          <span
            key={face.userId}
            aria-hidden="true"
            className={cn(
              'absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-antique/10 backdrop-blur-[10px]',
              mine && face.consent === 'pending' && 'ring-2 ring-brand-antique/80 ring-offset-2 ring-offset-transparent',
            )}
            style={{ left: `${face.x}%`, top: `${face.y}%`, width: `${face.r * 2.5}%`, height: `${face.r * 2.9}%` }}
          >
            {labelled ? (
              <span className="absolute top-full left-1/2 mt-1 -translate-x-1/2 rounded-full bg-brand-ink/75 px-2 py-0.5 text-[0.625rem] font-semibold whitespace-nowrap text-brand-antique">
                {mine ? (face.consent === 'pending' ? 'You · waiting for your yes' : 'You · kept blurred') : 'Not shown yet'}
              </span>
            ) : null}
          </span>
        )
      })}
      {blurred.length > 0 && !decorative ? (
        <span className="sr-only">
          {blurred.length === 1 ? 'One face is blurred' : `${blurred.length} faces are blurred`} until they agree to be shown.
        </span>
      ) : null}
    </div>
  )
}
