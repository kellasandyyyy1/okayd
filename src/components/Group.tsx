import { IconChevronRight, IconExternalLink, type Icon } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cx } from '../lib/cx'

/** Rows that belong together on one sheet, with an optional heading above and a note below. */
export function Group({ title, note, className, children }: { title?: string; note?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cx('grid grid-cols-1 gap-2', className)}>
      {title && <h3 className="px-1 font-semibold">{title}</h3>}
      <div className="overflow-hidden rounded-[1.25rem] card">{children}</div>
      {note && <div className="px-1 text-xs text-pretty text-muted">{note}</div>}
    </section>
  )
}

export function IconTile({ icon: Glyph, strong, danger, className }: { icon: Icon; strong?: boolean; danger?: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={cx('grid shrink-0 place-items-center transition-colors duration-300', danger ? 'bg-issue-fill text-issue' : strong ? 'bg-ink text-on-ink' : 'bg-fill text-ink', className ?? 'size-9 rounded-[0.625rem]')}>
      <Glyph size={20} stroke={1.75} />
    </span>
  )
}

/** Everything after the icon. Its line starts where the words do, like native lists. */
export const rowBody = 'flex min-h-14 min-w-0 flex-1 items-center gap-3 border-t py-2 pr-4 group-first/row:border-t-0'
export const rowShell = 'group/row flex w-full items-center gap-3 pl-4 text-left'

type RowProps = {
  icon?: Icon
  label: string
  /** Where it stands now, at the end of the row. */
  value?: ReactNode
  /** Shows a long value in full, on more lines. */
  wrap?: boolean
  /** For something that happens rather than opens. */
  plain?: boolean
  /** Red, for something to think about first. */
  danger?: boolean
  /** Opens a page, a page in a new tab, or does something here. None: only tells. */
  to?: string
  href?: string
  onClick?: () => void
}

export function Row({ icon, label, value, wrap, plain, danger, to, href, onClick }: RowProps) {
  const opens = to || href || onClick
  const content = (
    <>
      {icon && <IconTile icon={icon} danger={danger} />}
      <span className={rowBody}>
        <span className={cx('font-medium', danger && 'text-issue', value ? 'shrink-0' : 'min-w-0 flex-1')}>{label}</span>
        {value && <span className={cx('min-w-0 flex-1 text-right text-muted', wrap ? 'wrap-anywhere' : 'truncate')}>{value}</span>}
        {href && <span className="sr-only">(opens in a new tab)</span>}
        {href ? (
          <IconExternalLink size={18} stroke={1.75} aria-hidden="true" className="shrink-0 text-muted" />
        ) : (
          opens && !plain && <IconChevronRight size={18} stroke={1.75} aria-hidden="true" className="shrink-0 text-muted transition-transform duration-200 desktop:group-hover/row:translate-x-0.5" />
        )}
      </span>
    </>
  )
  const className = cx(rowShell, opens && 'transition-colors focus-visible:-outline-offset-2 active:bg-fill desktop:hover:bg-canvas')
  if (to) return <Link to={to} className={className}>{content}</Link>
  if (href) return <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{content}</a>
  if (onClick) return <button type="button" onClick={onClick} className={className}>{content}</button>
  return <div className={className}>{content}</div>
}
