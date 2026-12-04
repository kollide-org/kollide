import { cn } from '@/lib/utils'
import type { TrustStrip as TrustStripData } from '@/services'

interface Cell {
  value: string
  label: string
}

function cellsOf(trust: TrustStripData): Cell[] {
  const cells: Cell[] = [{ value: String(trust.evenings), label: trust.evenings === 1 ? 'evening' : 'evenings' }]
  cells.push(
    trust.reliability
      ? { value: `${trust.reliability.showedUp}/${trust.reliability.outOf}`, label: 'shows up' }
      : { value: 'New', label: 'to Kollide' },
  )
  if (trust.hosted > 0) cells.push({ value: String(trust.hosted), label: 'hosted' })
  cells.push({ value: String(trust.meetAgain), label: 'want to meet again' })
  return cells
}

/**
 * Where other apps show followers, Kollide shows a ticket stub: evenings
 * checked in at, how often they show up, what they've hosted, and how many
 * people want to meet them again. Every number is worked out, never typed in.
 */
export function TrustStrip({ trust, className }: { trust: TrustStripData; className?: string }) {
  const cells = cellsOf(trust)
  return (
    // The notches are cut with a mask, which would also cut a box shadow, so the shadow is drawn around the shape instead.
    <div className={cn('drop-shadow-[0_6px_14px_rgb(42_34_36/0.10)]', className)}>
      <div className="ticket-stub relative flex overflow-hidden rounded-2xl border border-border/70 bg-card text-card-foreground">
        <div className="flex shrink-0 items-center border-r-2 border-dashed border-foreground/15 px-3 sm:px-4" aria-hidden="true">
          <span className="eyebrow text-[0.625rem] text-primary [writing-mode:vertical-rl] rotate-180">Checked in</span>
        </div>
        <dl className="grid min-w-0 flex-1 grid-flow-col auto-cols-fr divide-x divide-border/70 py-3.5">
          {cells.map((cell) => (
            <div key={cell.label} className="flex min-w-0 flex-col-reverse items-center px-2 text-center">
              <dt className="mt-0.5 text-xs leading-tight text-muted-foreground">{cell.label}</dt>
              <dd className="font-display text-h3 leading-none tabular-nums">{cell.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}
