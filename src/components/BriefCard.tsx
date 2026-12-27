import { IconCalendar, IconCash, IconRefresh, IconRefreshDot, IconWallet, type Icon } from '@tabler/icons-react'
import type { ReactNode } from 'react'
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
    <dl className="grid grid-cols-1 overflow-hidden card">
      <div className="grid grid-cols-1 gap-5 p-4 tablet:p-5">
        <Text term="Goal">{brief.goal}</Text>
        <Text term={client ? 'What you’ll get' : 'What you’ll deliver'}>{brief.deliverables}</Text>
        {brief.reference_links && <Text term="References">{brief.reference_links}</Text>}
      </div>
      {(brief.due_date || !client) && (
        <Row icon={IconCalendar} term="Deadline">
          {brief.due_date ? formatDate(brief.due_date) : 'None set'}
        </Row>
      )}
      <Row icon={IconRefresh} term={client ? 'Rounds of changes' : 'Revision limit'}>
        {brief.revisions_included}
      </Row>
      <Row icon={IconCash} term="Price" strong={addons === 0}>
        {formatPeso(amount)}
      </Row>
      {addons > 0 && (
        <>
          <Row icon={IconRefreshDot} term="Extra rounds">
            {formatPeso(addons)}
          </Row>
          <Row icon={IconWallet} term="Total" strong>
            {formatPeso(total)}
          </Row>
        </>
      )}
    </dl>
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

function Row({ icon: Glyph, term, strong, children }: { icon: Icon; term: string; strong?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-13 items-center gap-3 border-t px-4 py-2 tablet:px-5">
      <dt className="flex min-w-0 flex-1 items-center gap-3 text-muted">
        <Glyph size={20} stroke={1.75} aria-hidden="true" className="shrink-0" />
        {term}
      </dt>
      <dd className={strong ? 'text-lg font-semibold tracking-tight tabular-nums' : 'text-base font-medium tabular-nums'}>{children}</dd>
    </div>
  )
}
