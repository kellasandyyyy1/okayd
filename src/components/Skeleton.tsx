import { cx } from '../lib/cx'

/** Size it like the content it stands in for, so nothing shifts on load. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cx('block animate-pulse rounded-control bg-fill', className)} />
}

export function Loading() {
  return (
    <span role="status" className="sr-only">
      Loading
    </span>
  )
}

/** Same row heights as DataList in both of its layouts. */
export function DataListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="@container overflow-hidden card">
      <Loading />
      <div className="hidden h-[calc(2.5rem+1px)] border-b @xl:block" />
      <div className="divide-y">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="box-content flex h-[calc(4.5rem+1px)] items-center justify-between gap-4 px-4 @xl:h-14">
            <div className="grid flex-1 gap-2">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-3 w-1/4 @xl:hidden" />
            </div>
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
    </div>
  )
}

/** Rows of a title over a smaller line, 64px each like the dashboard's lists. */
export function RowsSkeleton({ rows, className = 'h-16', plain }: { rows: number; className?: string; /** No lines between them. */ plain?: boolean }) {
  if (rows === 0) return <Skeleton className="h-[1.3125rem] w-3/5" />
  return (
    <div className={plain ? undefined : 'divide-y'}>
      <Loading />
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={cx('box-content grid content-center gap-2', className)}>
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="h-3 w-3/5" />
        </div>
      ))}
    </div>
  )
}

/** Exactly as tall as the Stepper in both of its layouts. */
export function StepperSkeleton({ now }: { now?: boolean }) {
  return (
    <div className="@container">
      <Skeleton className={cx('rounded-card @lg:h-[8rem]', now ? 'h-[7.5rem]' : 'h-[6.5rem]')} />
    </div>
  )
}

export function CommentsSkeleton() {
  return (
    <div className="grid gap-4">
      <Skeleton className="h-16 w-4/5 rounded-[1.125rem]" />
      <Skeleton className="h-11 w-3/5 justify-self-end rounded-[1.125rem]" />
      <Skeleton className="h-16 w-3/4 rounded-[1.125rem]" />
    </div>
  )
}
