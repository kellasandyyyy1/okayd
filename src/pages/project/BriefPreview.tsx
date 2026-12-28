import { cx } from '../../lib/cx'
import { formatDate } from '../../lib/dates'
import { formatPeso } from '../../lib/money'

type Props = { title: string; client: string; goal: string; deliverables: string; links: string; due: string; amount: number | null; rounds: number | null }

/** The brief as the client will read it, filling in while the editor types. */
export function BriefPreview({ title, client, goal, deliverables, links, due, amount, rounds }: Props) {
  return (
    <div className="grid grid-cols-1 gap-6">
      <div className="grid gap-1">
        <p className={cx('text-xl leading-7 font-semibold tracking-tight text-balance break-words transition-colors duration-300', !title.trim() && 'text-muted')}>{title.trim() || 'Project title'}</p>
        <p className="break-words text-muted">For {client.trim() || 'your client'}</p>
      </div>
      <p className={cx('text-3xl font-semibold tracking-tight break-words tabular-nums transition-colors duration-300', amount === null && 'text-muted')}>{formatPeso(amount ?? 0)}</p>
      <dl className="grid grid-cols-1 divide-y border-y">
        <Row term="Deadline">{due ? formatDate(due) : undefined}</Row>
        <Row term="Rounds of changes">{rounds?.toString()}</Row>
      </dl>
      <dl className="grid grid-cols-1 gap-5">
        <Text term="Goal">{goal}</Text>
        <Text term="What you’ll get">{deliverables}</Text>
        {links.trim() && <Text term="References">{links}</Text>}
      </dl>
    </div>
  )
}

function Row({ term, children }: { term: string; children?: string }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-3">
      <dt className="text-muted">{term}</dt>
      <dd className={cx('font-medium tabular-nums', !children && 'text-muted')}>{children ?? 'None set'}</dd>
    </div>
  )
}

function Text({ term, children }: { term: string; children: string }) {
  const text = children.trim()
  return (
    <div className="grid grid-cols-1 gap-1">
      <dt className="text-muted">{term}</dt>
      <dd className={cx('text-base text-pretty break-words whitespace-pre-line', !text && 'text-muted')}>{text || 'Not written yet'}</dd>
    </div>
  )
}
