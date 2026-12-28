import { IconArrowLeft, type Icon } from '@tabler/icons-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { Link, useLocation } from 'react-router'
import { Button, IconButton } from '../components/Button'
import { Kay, type KayState } from '../components/Kay'
import { Logo, Mark } from '../components/Logo'
import { Sheet } from '../components/Sheet'
import { Skeleton } from '../components/Skeleton'
import { cx } from '../lib/cx'
import { useNotifications } from '../lib/notifications'
import { useLayout } from '../lib/viewport'
import { Count } from './Count'
import { useGlide } from './glide'
import { nav, useCommandMenu } from './menu'
import { NavBar } from './NavBar'
import { Rail } from './Rail'
import { SidePanel } from './SidePanel'
import { useSidePanel } from './usePanel'

/** Kept by the page when its skeleton has the same panel, so a sheet opened while loading stays open. */
export type SheetState = [open: boolean, setOpen: Dispatch<SetStateAction<boolean>>]

type Props = {
  title: string
  /** The screen's one primary action. shortcut is a single key, desktop only. */
  action?: { label: string; icon?: Icon; shortcut?: string; loading?: boolean; disabled?: boolean; /** Handy, not the point of the screen: a plain button, and on phone the page places it itself. */ quiet?: boolean; onClick: () => void }
  /** For screens one level down. */
  back?: { to: string; label: string }
  /** Side panel. On phone it opens as a bottom sheet from the top bar. close: get it out of the way, to see the page. */
  panel?: { title: string; icon: Icon; /** New things inside, shown on the phone's button. */ count?: number; content: ReactNode | ((close: () => void) => ReactNode); footer?: ReactNode; sheet?: SheetState }
  /** The mascot's state, or null when the content shows its own. */
  kay?: KayState | null
  /** Opens the page. On phone Kay sits next to it, and only shows with it. */
  intro?: ReactNode
  /** Still loading: keeps room for the main action on phone. */
  pending?: boolean
  children: ReactNode
}

/**
 * Phone: top bar, one column, action bar and tabs at the bottom.
 * Tablet: top bar with nav; portrait stacks main over panel, landscape splits with a 320px panel.
 * Desktop: left rail, center, 360px panel. The rail and panel stay at the window's edges; the content between them stops at a readable width.
 */
export function AppShell({ title, action, back, panel, kay = 'idle', intro, pending, children }: Props) {
  const { pathname } = useLocation()
  const inSettings = pathname.startsWith('/settings')
  const current = pathname.startsWith('/projects') ? '/' : inSettings ? '/settings' : nav.find(({ to }) => to === pathname)?.to
  const layout = useLayout()
  // Settings only opens page by page on phone. On wider screens its list stays put.
  const place = inSettings && layout !== 'phone' ? '/settings' : pathname
  const glide = useGlide('pages', place, rankOf(place))
  const { unread } = useNotifications()
  const countFor = (to: string) => (to === '/notifications' ? unread : 0)
  const ownSheet = useState(false)
  const [sheetOpen, setSheetOpen] = panel?.sheet ?? ownSheet
  const usable = action?.loading || action?.disabled ? undefined : action
  useShortcut(layout === 'desktop' ? action?.shortcut : undefined, usable?.onClick)
  const openMenu = useCommandMenu(usable)

  const phone = layout === 'phone'
  const side = useSidePanel()
  const covered = Boolean(panel) && side.full
  const closeSheet = () => setSheetOpen(false)
  const makeWay = () => {
    if (phone) closeSheet()
    else if (side.full) void side.setFull(false)
  }
  const panelContent = typeof panel?.content === 'function' ? panel.content(makeWay) : panel?.content
  const desktop = layout === 'desktop'
  const items = nav.map((item) => ({ ...item, id: item.to, mark: <Count value={countFor(item.to)} className={cx('absolute -top-2 ring-2 ring-(--under)', phone ? 'left-3.5' : 'right-3')} /> }))

  return (
    <div
      data-shell
      style={side.style}
      className={cx(
        'visible-area grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto]',
        'desktop:grid-rows-1',
        panel ? 'desktop:grid-cols-[240px_minmax(0,1fr)_var(--panel-side)]' : 'desktop:grid-cols-[240px_minmax(0,1fr)]',
      )}
    >
      <a href="#main" className="sr-only z-10 rounded-control bg-ink px-4 py-3 text-on-ink focus:not-sr-only focus:absolute focus:top-2 focus:left-2">
        Skip to content
      </a>

      {desktop ? (
        <Rail current={current} countFor={countFor} onSearch={openMenu}>
          {kay && <Kay state={kay} />}
        </Rail>
      ) : (
        <header className="px-edge border-b bg-surface pt-[env(safe-area-inset-top)]">
          <div className="flex h-14 items-center gap-3 tablet:h-17 tablet:justify-between">
            {phone ? (
              <>
                <Link to={back?.to ?? '/'} aria-label={back?.label ?? 'okayd home'} className="-ml-2 grid size-11 place-items-center rounded-control">
                  {back ? <IconArrowLeft size={22} stroke={1.75} aria-hidden="true" /> : <Mark size={28} />}
                </Link>
                <h1 className="min-w-0 flex-1 truncate text-base font-semibold">{title}</h1>
                {panel && (
                  <div className="relative -mr-2">
                    <IconButton icon={panel.icon} label={`Open ${panel.title.toLowerCase()}${panel.count ? `, ${panel.count} new` : ''}`} onClick={() => setSheetOpen(true)} />
                    <AnimatePresence initial={false}>
                      {Boolean(panel.count) && (
                        <motion.span
                          aria-hidden="true"
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          exit={{ scale: 0 }}
                          transition={{ type: 'spring', stiffness: 520, damping: 24 }}
                          className="pointer-events-none absolute top-0 left-[1.375rem]"
                        >
                          <Count value={panel.count!} className="ring-2 ring-surface" />
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </>
            ) : (
              <>
                <Link to="/" aria-label="okayd home" className="flex h-11 items-center rounded-control">
                  <Logo />
                </Link>
                <NavBar inline name="editor" label="Main" current={current} items={items} className="w-[584px]" />
              </>
            )}
          </div>
        </header>
      )}

      <div
        key="content"
        className={cx(
          'relative grid min-h-0 grid-cols-1 desktop:contents',
          panel && 'tablet:portrait:grid-rows-[minmax(0,1fr)_var(--panel-below)] tablet:landscape:grid-cols-[minmax(0,1fr)_var(--panel-side)]',
        )}
      >
        <main id="main" inert={covered} data-toast-area tabIndex={-1} className="px-edge min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain py-4 outline-none tablet:py-6 desktop:py-8">
          <motion.div style={glide} className="mx-auto max-w-[72.5rem]">
            {!phone && (
              <div className="mb-6 flex min-h-11 items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-1">
                  {back && (
                    <Link to={back.to} aria-label={back.label} title={back.label} className="-ml-3 grid size-11 shrink-0 place-items-center rounded-control transition-colors active:bg-fill desktop:hover:bg-fill">
                      <IconArrowLeft size={22} stroke={1.75} aria-hidden="true" />
                    </Link>
                  )}
                  {kay && !desktop && <Kay state={kay} />}
                  <h1 className="line-clamp-2 min-w-0 text-2xl font-semibold tracking-tight">{title}</h1>
                </div>
                {action && (
                  <Button variant={action.quiet ? 'secondary' : 'primary'} icon={action.icon} shortcut={action.shortcut} loading={action.loading} disabled={action.disabled} onClick={action.onClick}>
                    {action.label}
                  </Button>
                )}
              </div>
            )}
            {intro && (
              <div className="mb-6 flex items-center gap-4">
                {phone && kay && <Kay state={kay} />}
                <div className="min-w-0 flex-1">{intro}</div>
              </div>
            )}
            {children}
          </motion.div>
        </main>
        {panel && !phone && (
          <SidePanel title={panel.title} panel={side} footer={panel.footer}>
            {panelContent}
          </SidePanel>
        )}
      </div>

      {phone && (
        <div className="border-t bg-surface pb-[env(safe-area-inset-bottom)]">
          {pending && (
            <div className="px-edge pt-3 pb-1">
              <Skeleton className="h-11" />
            </div>
          )}
          {action && !action.quiet && (
            <div className="px-edge pt-3 pb-1 [[data-keyboard]_&]:pb-3">
              <Button variant="primary" icon={action.icon} loading={action.loading} disabled={action.disabled} onClick={action.onClick} className="w-full">
                {action.label}
              </Button>
            </div>
          )}
          <div className="px-edge py-2 [[data-keyboard]_&]:hidden">
            <NavBar name="editor" label="Main" current={current} items={items} />
          </div>
        </div>
      )}

      {panel && phone && (
        <Sheet resizable open={sheetOpen} onClose={closeSheet} title={panel.title} footer={panel.footer}>
          {panelContent}
        </Sheet>
      )}
    </div>
  )
}

/** One level deeper counts as forward, and so does a tab further along. */
function rankOf(path: string) {
  if (path.startsWith('/projects/')) return path.endsWith('/edit') ? 200 : 100
  if (path.startsWith('/settings/')) return 50
  return Math.max(0, nav.findIndex(({ to }) => to === path))
}

function useShortcut(key: string | undefined, run: (() => void) | undefined) {
  const latest = useRef(run)
  useEffect(() => {
    latest.current = run
  })
  useEffect(() => {
    if (!key) return
    function onKeyDown(event: KeyboardEvent) {
      const busy =
        event.metaKey || event.ctrlKey || event.altKey || event.repeat || document.querySelector('dialog[open]') ||
        (event.target as Element).closest?.('input, textarea, select, [contenteditable]')
      if (busy || event.key.toLowerCase() !== key?.toLowerCase()) return
      event.preventDefault()
      latest.current?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [key])
}
