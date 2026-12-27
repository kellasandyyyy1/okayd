import { cx } from '../lib/cx'

export function Count({ value, className }: { value: number; className?: string }) {
  if (value === 0) return null
  return (
    <span className={cx('grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1.5 text-xs font-medium text-on-ink tabular-nums', className)}>
      {value > 9 ? '9+' : value}
      <span className="sr-only"> new</span>
    </span>
  )
}
