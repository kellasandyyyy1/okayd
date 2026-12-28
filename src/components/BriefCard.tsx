import { IconCalendar, IconCash, IconRefresh, IconRefreshDot, IconWallet, type Icon } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import { formatDate } from '../lib/dates'
import { formatPeso } from '../lib/money'
import type { Brief } from '../lib/types'

type Props = {
  brief: Brief
  amount: number
  addons: number
  total: number
  /** The client gets what the editor delivers. */
  viewer: 'editor' | 'client'
}

/** What was agreed: the writing first, then the terms as rows. */
export function BriefCard({ brief, amount, addons, total, viewer }: Props) {
  const client = viewer === 'client'
  return (
    <div className="@container overflow-hidden card">
      <dl className="grid grid-cols-1 gap-5 p-4 tablet:p-6">
        <Text term="Goal">{brief.goal}</Text>
        <Text term={client ? 'What you’ll get' : 'What you’ll deliver'}>{brief.deliverables}</Text>
        {brief.reference_links && <Text term="References">{brief.reference_links}</Text>}
      </dl>
      {/* Rows when narrow. Side by side with room for it. */}
      <dl className="grid divide-y border-t @xl:auto-cols-fr @xl:grid-flow-col @xl:divide-x @xl:divide-y-0">
        {(brief.due_date || !client) && (
          <Term icon={IconCalendar} term="Deadline">
            {brief.due_date ? formatDate(brief.due_date) : 'None set'}
          </Term>
        )}
        <Term icon={IconRefresh} term={client ? 'Rounds of changes' : 'Revision limit'}>
          {brief.revisions_included}
        </Term>
        <Term icon={IconCash} term="Price" strong={addons === 0}>
          {formatPeso(amount)}
        </Term>
        {addons > 0 && (
          <>
            <Term icon={IconRefreshDot} term="Extra rounds">
              {formatPeso(addons)}
            </Term>
            <Term icon={IconWallet} term="Total" strong>
              {formatPeso(total)}
            </Term>
          </>
        )}
      </dl>
    </div>
  )
}

function Text({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid gap-1">
      <dt className="text-sm text-muted">{term}</dt>
      <dd className="max-w-[68ch] min-w-0 text-base text-pretty break-words whitespace-pre-line">{children}</dd>
    </div>
  )
}

function Term({ icon: Glyph, term, strong, children }: { icon: Icon; term: string; strong?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-14 items-center gap-3 px-4 py-2 tablet:px-6 @xl:flex-col @xl:items-start @xl:gap-1 @xl:px-4 @xl:py-4 @xl:first:pl-6">
      <dt className="flex min-w-0 flex-1 items-center gap-3 text-muted @xl:gap-2 @xl:text-xs">
        <Glyph size={18} stroke={1.75} aria-hidden="true" className="shrink-0" />
        {term}
      </dt>
      <dd className={cx('text-base tracking-tight tabular-nums', strong ? 'font-semibold' : 'font-medium')}>{children}</dd>
    </div>
  )
}
