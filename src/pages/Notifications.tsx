import { IconCheck } from '@tabler/icons-react'
import { Link } from 'react-router'
import { Button } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { Group, IconTile } from '../components/Group'
import { LoadError } from '../components/LoadError'
import { Loading, Skeleton } from '../components/Skeleton'
import { cx } from '../lib/cx'
import { dayGroup, formatDateTime, formatWithin } from '../lib/dates'
import { describe, noticeIcons, useNotifications } from '../lib/notifications'
import type { Notification } from '../lib/types'
import { useTask } from '../lib/useTask'
import { useLayout } from '../lib/viewport'
import { AppShell } from '../shell/AppShell'

// The day sits above its rows, or beside them on desktop so they stay easy to read across.
const day = 'desktop:grid-cols-[10rem_minmax(0,1fr)] desktop:gap-6 desktop:*:first:pt-5'

export default function Notifications() {
  const { items, error, unread, reload, markRead } = useNotifications()
  const { busy, run } = useTask()
  const phone = useLayout() === 'phone'
  const markAll = { label: 'Mark all as read', icon: IconCheck, loading: busy, onClick: () => void run(() => markRead()) }

  // Newest first already, so each day's rows are together.
  const days = new Map<string, Notification[]>()
  for (const item of items ?? []) {
    const name = dayGroup(item.created_at)
    days.set(name, [...(days.get(name) ?? []), item])
  }

  return (
    <AppShell
      title="Notifications"
      kay={error || items?.length === 0 ? null : 'idle'}
      intro={
        phone &&
        !error &&
        items?.length !== 0 && (
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="text-xl font-semibold tracking-tight">{!items ? <Skeleton className="h-6 w-20" /> : unread > 0 ? `${unread} new` : 'You’re all caught up'}</p>
            {unread > 0 && (
              <Button loading={busy} onClick={markAll.onClick} className="rounded-full">
                {markAll.label}
              </Button>
            )}
          </div>
        )
      }
      action={unread > 0 ? { ...markAll, quiet: true } : undefined}
    >
      {error ? (
        <LoadError message={error} onRetry={reload} />
      ) : !items ? (
        <NoticesSkeleton />
      ) : items.length === 0 ? (
        <EmptyState kay="idle" title="Nothing new yet">
          When a client comments, approves or pays, it shows up here.
        </EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {[...days].map(([name, notices]) => (
            <Group key={name} title={name} className={day}>
              <ul>
                {notices.map((item) => (
                  <li key={item.id} className="group/row">
                    <Notice item={item} />
                  </li>
                ))}
              </ul>
            </Group>
          ))}
        </div>
      )}
    </AppShell>
  )
}

function Notice({ item }: { item: Notification }) {
  const fresh = !item.read_at
  return (
    <Link to={`/projects/${item.project_id}`} className="flex gap-3 pl-4 transition-colors focus-visible:-outline-offset-2 active:bg-fill desktop:hover:bg-canvas">
      <IconTile icon={noticeIcons[item.kind]} strong={fresh} className="mt-3 size-10 rounded-full" />
      <span className="flex min-w-0 flex-1 gap-3 border-t py-3 pr-4 group-first/row:border-t-0">
        <span className="min-w-0 flex-1 self-center">
          <span className={cx('block break-words', fresh && 'font-semibold')}>
            {fresh && <span className="sr-only">New: </span>}
            {describe(item)}
          </span>
          <span className="block truncate text-xs text-muted">{item.projects.title}</span>
        </span>
        <span className="grid shrink-0 content-start justify-items-end gap-2 pt-0.5">
          <time dateTime={item.created_at} title={formatDateTime(item.created_at)} className="text-xs text-muted tabular-nums">
            {formatWithin(item.created_at)}
          </time>
          <span aria-hidden="true" className={cx('size-2 rounded-full bg-ink transition-[scale,opacity] duration-300', !fresh && 'scale-0 opacity-0')} />
        </span>
      </span>
    </Link>
  )
}

function NoticesSkeleton() {
  return (
    <>
      <Loading />
      <section aria-hidden="true" className={cx('grid grid-cols-1 gap-2', day)}>
        <div>
          <Skeleton className="h-[1.3125rem] w-16" />
        </div>
        <div className="overflow-hidden rounded-[1.25rem] card">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex h-16 items-center gap-3 px-4">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="grid flex-1 gap-2">
                <Skeleton className="h-4 w-3/5" />
                <Skeleton className="h-3 w-2/5" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
