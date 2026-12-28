import { IconEye, IconEyeFilled, IconFileText, IconFileTextFilled, IconMessage, IconMessageFilled, type Icon } from '@tabler/icons-react'
import { motion } from 'motion/react'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Logo, Mark } from '../../components/Logo'
import { LegalLinks } from '../../legal/LegalLinks'
import { cx } from '../../lib/cx'
import { useLayout } from '../../lib/viewport'
import { useGlide } from '../../shell/glide'
import { NavBar } from '../../shell/NavBar'
import { SidePanel } from '../../shell/SidePanel'
import type { SidePanelState } from '../../shell/usePanel'
import { ThemeButton } from '../../shell/ThemeButton'

export type ClientTab = 'project' | 'comments' | 'brief'

const tabs: { id: ClientTab; label: string; icon: Icon; filled: Icon }[] = [
  { id: 'project', label: 'Project', icon: IconEye, filled: IconEyeFilled },
  { id: 'comments', label: 'Comments', icon: IconMessage, filled: IconMessageFilled },
  { id: 'brief', label: 'Brief', icon: IconFileText, filled: IconFileTextFilled },
]

type Props = {
  title: string
  subtitle: string
  tab: ClientTab
  onTab: (tab: ClientTab) => void
  /** Phone: a new comment is waiting in its tab. */
  unseen?: boolean
  /** What the client can do now, main action last. */
  actions?: ReactNode
  project: ReactNode
  brief: ReactNode
  comments: ReactNode
  /** Tablet and desktop: how the comments sit beside the project. */
  side: SidePanelState
  /** Under the comments. On phone it takes the actions' place while they're open. */
  composer?: ReactNode
  /** Desktop left rail. */
  rail: ReactNode
}

/**
 * Phone: one tab at a time, actions and tabs in thumb reach.
 * Tablet: portrait stacks the preview over the comments, landscape puts them in a 320px panel.
 * Desktop: versions on the left, preview in the center, comments on the right.
 */
export function ClientShell({ title, subtitle, tab, onTab, unseen, actions, project, brief, comments, side, composer, rail }: Props) {
  const layout = useLayout()
  const phone = layout === 'phone'
  const glide = useGlide('client', tab, tabs.findIndex(({ id }) => id === tab))
  const desktop = layout === 'desktop'
  const writing = phone && tab === 'comments' && composer

  // Phone tabs share one scroller, so each gets its own place back. Comments choose theirs.
  const main = useRef<HTMLElement>(null)
  const places = useRef<Partial<Record<ClientTab, number>>>({})
  useLayoutEffect(() => {
    if (phone && tab !== 'comments' && main.current) main.current.scrollTop = places.current[tab] ?? 0
  }, [phone, tab])

  return (
    <div data-shell style={side.style} className="visible-area grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] desktop:grid-cols-[240px_minmax(0,1fr)_var(--panel-side)] desktop:grid-rows-1">
      {desktop ? (
        <div className="flex min-h-0 flex-col justify-between gap-6 overflow-y-auto border-r p-4">
          <div className="grid gap-6">
            <div className="flex h-11 items-center px-3">
              <Logo />
            </div>
            {rail}
          </div>
          <div className="grid shrink-0 justify-items-start">
            <LegalLinks className="px-3" />
            <ThemeButton />
          </div>
        </div>
      ) : (
        <header className="px-edge border-b bg-surface pt-[env(safe-area-inset-top)]">
          <div className="flex min-h-14 items-center gap-3">
            {phone ? <Mark size={28} className="shrink-0" /> : <Logo />}
            <Title title={title} subtitle={subtitle} className={cx('min-w-0 flex-1', !phone && 'ml-3 border-l pl-6')} small />
            {!phone && actions && <div className="flex shrink-0 gap-3">{actions}</div>}
            <div className="-mr-2">
              <ThemeButton />
            </div>
          </div>
        </header>
      )}

      <div key="content" className="relative grid min-h-0 grid-cols-1 tablet:portrait:grid-rows-[minmax(0,1fr)_var(--panel-below)] tablet:landscape:grid-cols-[minmax(0,1fr)_var(--panel-side)] desktop:contents">
        <main ref={main} inert={side.full} onScroll={(event) => (places.current[tab] = event.currentTarget.scrollTop)} data-toast-area className="px-edge min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain py-4 tablet:py-6 desktop:py-8 desktop:*:mx-auto desktop:*:max-w-[72.5rem]">
          {desktop && (
            <div className="mb-6 flex min-h-11 items-center justify-between gap-4">
              <Title title={title} subtitle={subtitle} className="min-w-0" />
              {actions && <div className="flex shrink-0 gap-3">{actions}</div>}
            </div>
          )}
          {phone ? (
            <motion.div style={glide}>
              {/* Kept in place, so a video or a half-written note survives a tab change. */}
              <div hidden={tab !== 'project'}>{project}</div>
              {tab === 'comments' && <Tab title="Comments">{comments}</Tab>}
              {tab === 'brief' && <Tab title="Brief">{brief}</Tab>}
            </motion.div>
          ) : (
            <div className="grid grid-cols-1 gap-8">
              {project}
              <section className="grid gap-4 border-t pt-6">
                <h2 className="text-base font-semibold">Brief</h2>
                {brief}
              </section>
            </div>
          )}
          {!desktop && <LegalLinks className="mt-8 border-t pt-2" />}
        </main>
        {!phone && (
          <SidePanel title="Comments" panel={side} footer={composer}>
            {comments}
          </SidePanel>
        )}
      </div>

      {phone && (
        <div className="border-t bg-surface pb-[env(safe-area-inset-bottom)]">
          {writing ? (
            <div className="px-edge pt-2 pb-1 [[data-keyboard]_&]:pb-3">{composer}</div>
          ) : (
            actions && <div className="px-edge flex gap-3 pt-3 pb-1 *:flex-auto [[data-keyboard]_&]:pb-3">{actions}</div>
          )}
          <div className="px-edge py-2 [[data-keyboard]_&]:hidden">
            <NavBar
              name="client"
              label="Project"
              current={tab}
              className="mx-auto max-w-[22.5rem]"
              items={tabs.map(({ id, label, icon, filled }) => ({
                id,
                label,
                icon,
                filled,
                onSelect: () => onTab(id),
                mark: id === 'comments' && unseen && (
                  <span className="absolute -top-0.5 -right-1 size-3 rounded-full border-2 border-(--under) bg-ink">
                    <span className="sr-only">New comment</span>
                  </span>
                ),
              }))}
            />
          </div>
        </div>
      )}
    </div>
  )
}

function Title({ title, subtitle, small, className }: { title: string; subtitle: string; small?: boolean; className?: string }) {
  return (
    <div className={className}>
      <h1 className={small ? 'truncate text-base leading-snug font-semibold' : 'line-clamp-2 text-2xl font-semibold tracking-tight'}>{title}</h1>
      <p className={cx('truncate text-muted', small && 'text-xs')}>{subtitle}</p>
    </div>
  )
}

function Tab({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-4">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </section>
  )
}
