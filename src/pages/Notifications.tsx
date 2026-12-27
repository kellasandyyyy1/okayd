import { IconCheck, IconChevronRight } from '@tabler/icons-react'
import { Link } from 'react-router'
import { EmptyState } from '../components/EmptyState'
import { LoadError } from '../components/LoadError'
import { DataListSkeleton } from '../components/Skeleton'
import { cx } from '../lib/cx'
import { formatAgo } from '../lib/dates'
import { describe, useNotifications } from '../lib/notifications'
import { useTask } from '../lib/useTask'
import { useLayout } from '../lib/viewport'
import { AppShell } from '../shell/AppShell'

export default function Notifications() {
  const { items, error, unread, reload, markRead } = useNotifications()
  const { busy, run } = useTask()
  const phone = useLayout() === 'phone'
  return (
    <AppShell
      title="Notifications"
      kay={error || items?.length === 0 ? null : 'idle'}
      intro={phone && !error && items?.length !== 0 && <p className="text-pretty text-muted">What your clients did, newest first.</p>}
      action={unread > 0 ? { label: 'Mark all as read', icon: IconCheck, loading: busy, onClick: () => run(() => markRead()) } : undefined}
    >
      {error ? (
        <LoadError message={error} onRetry={reload} />
      ) : !items ? (
        <DataListSkeleton />
      ) : items.length === 0 ? (
        <EmptyState kay="idle" title="Nothing new yet">
          When a client comments, approves or pays, it shows up here.
        </EmptyState>
      ) : (
        <ul className="divide-y overflow-hidden card">
          {items.map((item) => (
            <li key={item.id}>
              <Link to={`/projects/${item.project_id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors focus-visible:-outline-offset-2 active:bg-fill desktop:hover:bg-canvas">
                <span aria-hidden="true" className={cx('size-2 shrink-0 rounded-full', !item.read_at && 'bg-ink')} />
                <span className="min-w-0 flex-1">
                  <span className={cx('block break-words', item.read_at ? 'text-muted' : 'font-medium')}>
                    {!item.read_at && <span className="sr-only">New: </span>}
                    {describe(item)}
                  </span>
                  <span className="block truncate text-xs text-muted">{item.projects.title}</span>
                </span>
                <span className="shrink-0 text-xs text-muted tabular-nums">{formatAgo(item.created_at)}</span>
                <IconChevronRight size={18} stroke={1.75} aria-hidden="true" className="shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  )
}
