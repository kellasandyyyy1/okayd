import type { Icon } from '@tabler/icons-react'
import { motion, useTransform } from 'motion/react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cx } from '../lib/cx'
import { useMarker } from './marker'

type Item = {
  id: string
  label: string
  icon: Icon
  /** Shown while it's the open one. */
  filled: Icon
  /** Sits on the icon's corner. */
  mark?: ReactNode
} & ({ to: string; onSelect?: undefined } | { onSelect: () => void; to?: undefined })

type Props = {
  name: string
  label: string
  items: Item[]
  current: string | undefined
  /** Tablet: words beside the icons, for the top bar. */
  inline?: boolean
  className?: string
}

/** Phone and tablet: a soft pill where a light marker slides to the open item. */
export function NavBar({ name, label, items, current, inline, className }: Props) {
  const index = items.findIndex(({ id }) => id === current)
  const { value, go } = useMarker(name, index)
  const x = useTransform(value, (at) => `${at * 100}%`)

  return (
    <nav aria-label={label} className={cx('bg-fill p-1', inline ? 'rounded-full' : 'rounded-[22px] max-[359px]:-mx-2', className)}>
      <div className={cx('relative flex', inline ? 'h-11' : 'h-13')}>
        {index >= 0 && <motion.span aria-hidden="true" data-marker style={{ x, width: `${100 / items.length}%` }} className={cx('absolute inset-y-0 left-0 bg-tab shadow-tab', inline ? 'rounded-full' : 'rounded-[18px]')} />}
        {items.map((item, at) => {
          const open = at === index
          const Glyph = open ? item.filled : item.icon
          const shared = {
            'aria-current': open ? ('page' as const) : undefined,
            className: cx(
              'group relative flex min-w-0 flex-1 items-center justify-center font-medium transition-colors select-none focus-visible:-outline-offset-2',
              inline ? 'gap-2 rounded-full' : 'flex-col rounded-[18px] gap-0.5 text-xs leading-4 max-[359px]:tracking-tight',
              // What the count is cut out of.
              open ? 'text-ink [--under:var(--tab)]' : 'text-muted [--under:var(--fill)] active:text-ink',
            ),
          }
          const content = (
            <>
              <span className="relative transition-transform duration-200 group-active:scale-90">
                <Glyph size={inline ? 20 : 22} stroke={1.75} aria-hidden="true" />
                {item.mark}
              </span>
              <span className="whitespace-nowrap">{item.label}</span>
            </>
          )
          return item.to !== undefined ? (
            <Link key={item.id} to={item.to} onClick={() => go(at)} {...shared}>
              {content}
            </Link>
          ) : (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                go(at)
                item.onSelect()
              }}
              {...shared}
            >
              {content}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
