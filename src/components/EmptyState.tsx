import type { Icon } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { Kay, type KayState } from './Kay'

type Props = { title: string; children: ReactNode; action?: ReactNode } & ({ icon: Icon; kay?: undefined } | { kay: KayState; icon?: undefined })

export function EmptyState({ icon: Glyph, kay, title, children, action }: Props) {
  return (
    <div className="grid justify-items-center gap-4 card px-6 py-12 text-center">
      {kay ? <Kay state={kay} /> : Glyph && <Glyph size={32} stroke={1.5} aria-hidden="true" />}
      <div className="grid gap-1">
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="max-w-[44ch] text-pretty text-muted">{children}</p>
      </div>
      {action}
    </div>
  )
}
