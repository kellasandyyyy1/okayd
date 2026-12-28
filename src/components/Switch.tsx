import type { Icon } from '@tabler/icons-react'
import { useId } from 'react'
import { IconTile, rowBody, rowShell } from './Group'
import { Skeleton } from './Skeleton'

type Props = { icon?: Icon; label: string; hint?: string; /** undefined while loading */ checked?: boolean; onChange: (checked: boolean) => void }

/** A row for a Group. Takes effect at once, and the whole row can be tapped. */
export function Switch({ icon, label, hint, checked, onChange }: Props) {
  const id = useId()
  return (
    <label className={`${rowShell} cursor-pointer`}>
      {icon && <IconTile icon={icon} />}
      <span className={rowBody}>
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="font-medium">{label}</span>
          {hint && (
            <span id={id} className="text-xs text-pretty text-muted">
              {hint}
            </span>
          )}
        </span>
        {checked === undefined ? (
          <Skeleton className="h-7 w-12 shrink-0 rounded-full" />
        ) : (
          <span className="group/switch relative h-7 w-12 shrink-0">
            <input
              type="checkbox"
              role="switch"
              aria-describedby={hint && id}
              checked={checked}
              onChange={(event) => onChange(event.target.checked)}
              className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-full border border-transparent bg-control transition-colors duration-250 checked:bg-ink"
            />
            {/* Stretches a little under the finger. */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-stage-ink shadow-tab transition-[left,width,background-color] duration-250 group-active/row:w-7 peer-checked:left-[1.375rem] peer-checked:bg-on-ink group-active/row:peer-checked:left-[1.125rem]"
            />
          </span>
        )}
      </span>
    </label>
  )
}
