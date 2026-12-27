import { IconAlertCircle, IconCheck, IconClock, type Icon } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { cx } from '../lib/cx'

export type Status = 'neutral' | 'paid' | 'waiting' | 'issue'

const styles: Record<Status, { className: string; icon?: Icon }> = {
  neutral: { className: 'bg-fill text-ink' },
  paid: { className: 'bg-paid-fill text-paid', icon: IconCheck },
  waiting: { className: 'bg-waiting-fill text-waiting', icon: IconClock },
  issue: { className: 'bg-issue-fill text-issue', icon: IconAlertCircle },
}

export function Badge({ status = 'neutral', children }: { status?: Status; children: ReactNode }) {
  const { className, icon: Glyph } = styles[status]
  return (
    <span className={cx('inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap', className)}>
      {Glyph && <Glyph size={14} stroke={2} aria-hidden="true" />}
      {children}
    </span>
  )
}
