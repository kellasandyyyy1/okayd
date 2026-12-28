import { IconCheck, type Icon } from '@tabler/icons-react'
import { cx } from '../lib/cx'

export type Step = { label: string; icon: Icon }

/** Set current to steps.length when everything is done. now: what that means for this person, in place of the step's name. */
export function Stepper({ label, steps, current, now }: { label: string; steps: Step[]; current: number; now?: { title: string; text: string } }) {
  const finished = current >= steps.length
  const next = steps[current + 1]
  const Glyph = finished ? IconCheck : steps[current].icon
  return (
    <div className="@container">
      <div className="grid gap-4 card p-4">
        {/* Without now, the list below says the same to screen readers. */}
        <div aria-hidden={!now} className={cx('flex gap-3', now ? 'min-h-16 items-start @lg:min-h-12 @lg:items-center' : 'items-center')}>
          <span className={cx('grid size-12 shrink-0 place-items-center rounded-full transition-colors', finished ? 'bg-paid-fill text-paid' : 'bg-ink text-on-ink')}>
            <Glyph size={24} stroke={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            {now ? (
              <>
                <h2 className="truncate text-lg leading-6 font-semibold tracking-tight">{now.title}</h2>
                {/* Two lines of room when narrow, so the page below keeps its place. */}
                <p className="line-clamp-2 text-sm text-pretty text-muted">{now.text}</p>
              </>
            ) : (
              <>
                <p className="truncate text-lg leading-6 font-semibold tracking-tight">{finished ? 'All done' : steps[current].label}</p>
                <p className="truncate text-sm text-muted">{finished ? 'Every step is finished' : next ? `Next: ${next.label}` : 'Last step'}</p>
              </>
            )}
          </div>
          <span aria-hidden="true" className={cx('shrink-0 self-start text-sm leading-6 text-muted tabular-nums', now && 'hidden @lg:block')}>
            {Math.min(current + 1, steps.length)} of {steps.length}
          </span>
        </div>
        <ol aria-label={label} className="flex gap-1">
          {steps.map((step, index) => {
            const done = index < current
            const active = index === current
            return (
              <li key={step.label} aria-current={active ? 'step' : undefined} className="relative grid min-w-0 flex-1 gap-2">
                <span aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-fill">
                  <span
                    className={cx(
                      'block h-full origin-left rounded-full transition-[scale,background-color] duration-500',
                      finished ? 'bg-paid' : 'bg-ink',
                      done || active ? 'scale-x-100' : 'scale-x-0',
                    )}
                  />
                </span>
                {/* Narrow containers have no room for every label. The current one is above. */}
                <span className={cx('sr-only text-xs @lg:not-sr-only', active ? 'font-semibold' : 'text-muted')}>
                  {step.label}
                  {done && <span className="sr-only">, done</span>}
                </span>
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}
