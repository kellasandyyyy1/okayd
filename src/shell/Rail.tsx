import { IconSearch } from '@tabler/icons-react'
import { motion, useTransform } from 'motion/react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Logo } from '../components/Logo'
import { cx } from '../lib/cx'
import { useSession } from '../lib/session'
import { Count } from './Count'
import { useMarker } from './marker'
import { nav } from './menu'

const mac = /Mac/.test(navigator.userAgent)
const STEP = 48 // an item and the gap under it

const pages = nav.filter(({ to }) => to !== '/settings')
const settings = nav.find(({ to }) => to === '/settings')!

type Props = { current: string | undefined; countFor: (to: string) => number; onSearch?: () => void; children?: ReactNode }

/** Desktop: search and pages at the top, the account and its settings at the bottom. */
export function Rail({ current, countFor, onSearch, children }: Props) {
  const email = useSession()?.user.email
  const index = pages.findIndex(({ to }) => to === current)
  const { value, go } = useMarker('rail', index)
  const y = useTransform(value, (at) => at * STEP)
  const inSettings = current === settings.to
  const Gear = inSettings ? settings.filled : settings.icon

  return (
    <div className="flex min-h-0 flex-col gap-6 overflow-x-hidden overflow-y-auto border-r p-3">
      <Link to="/" aria-label="okayd home" className="mt-1 flex h-11 shrink-0 items-center self-start rounded-full px-3">
        <Logo />
      </Link>
      <nav aria-label="Main" className="flex flex-1 flex-col gap-4">
        <button
          type="button"
          aria-keyshortcuts="Control+K Meta+K"
          onClick={onSearch}
          className="flex h-11 shrink-0 items-center gap-3 rounded-full bg-fill px-4 text-muted transition-colors hover:text-ink"
        >
          <IconSearch size={20} stroke={1.75} aria-hidden="true" />
          Search
          <kbd aria-hidden="true" className="ml-auto font-sans text-xs">
            {mac ? '⌘K' : 'Ctrl K'}
          </kbd>
        </button>
        <div className="relative grid gap-1">
          {index >= 0 && <motion.span aria-hidden="true" data-marker style={{ y }} className="absolute inset-x-0 top-0 h-11 rounded-full bg-tab shadow-tab" />}
          {pages.map(({ to, label, icon, filled }, at) => {
            const Glyph = at === index ? filled : icon
            return (
              <Link
                key={to}
                to={to}
                aria-current={at === index ? 'page' : undefined}
                onClick={() => go(at)}
                className={cx('relative flex h-11 items-center gap-3 rounded-full px-4 font-medium transition-colors', at === index ? 'text-ink' : 'text-muted hover:text-ink')}
              >
                <Glyph size={20} stroke={1.75} aria-hidden="true" />
                {label}
                <Count value={countFor(to)} className="ml-auto" />
              </Link>
            )
          })}
        </div>
        <div className="mt-auto grid grid-cols-1 gap-4">
          {children}
          <Link
            to={settings.to}
            aria-current={inSettings ? 'page' : undefined}
            className={cx('group flex h-14 items-center gap-3 rounded-full pr-4 pl-2 transition-colors', inSettings ? 'bg-tab shadow-tab' : 'hover:bg-fill')}
          >
            <span className={cx('grid size-10 shrink-0 place-items-center rounded-full transition-colors', inSettings ? 'bg-ink text-on-ink' : 'bg-fill text-ink')}>
              <Gear size={20} stroke={1.75} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 leading-snug">
              <span className="block font-medium">{settings.label}</span>
              {/* Which account this is, for people with more than one. */}
              <span title={email} className="block truncate text-xs text-muted">{email}</span>
            </span>
          </Link>
        </div>
      </nav>
    </div>
  )
}
