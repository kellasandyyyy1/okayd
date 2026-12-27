import { useId } from 'react'
import { Skeleton } from './Skeleton'

type Props = { label: string; hint?: string; /** undefined while loading */ checked?: boolean; onChange: (checked: boolean) => void }

/** Takes effect at once. The whole row can be tapped. */
export function Switch({ label, hint, checked, onChange }: Props) {
  const id = useId()
  return (
    <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4 py-2">
      <span className="grid gap-0.5">
        <span className="font-medium">{label}</span>
        {hint && (
          <span id={id} className="text-xs text-pretty text-muted">
            {hint}
          </span>
        )}
      </span>
      {checked === undefined ? (
        <Skeleton className="h-6 w-10 shrink-0 rounded-full" />
      ) : (
        <span className="relative h-6 w-10 shrink-0">
          <input
            type="checkbox"
            role="switch"
            aria-describedby={hint && id}
            checked={checked}
            onChange={(event) => onChange(event.target.checked)}
            className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-full border border-control bg-surface transition-colors checked:border-ink checked:bg-ink"
          />
          <span aria-hidden="true" className="pointer-events-none absolute top-1 left-1 size-4 rounded-full bg-control transition-[translate,background-color] duration-150 peer-checked:translate-x-4 peer-checked:bg-on-ink" />
        </span>
      )}
    </label>
  )
}
