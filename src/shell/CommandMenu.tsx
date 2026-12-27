import { IconArrowRight, IconFolder, IconHelpCircle, IconLogout, IconMoon, IconPlus, IconSearch, IconSun, type Icon } from '@tabler/icons-react'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { listProjects } from '../lib/api'
import { cx } from '../lib/cx'
import { useTheme } from '../lib/theme'
import { useQuery } from '../lib/useQuery'
import { nav, type PageAction } from './menu'

type Item = { id: string; group: string; label: string; detail?: string; icon: Icon; run: () => void }
type Props = { action?: PageAction; onAction: () => void; onSignOut: () => void; onClose: () => void }

/** Desktop only, opened with Ctrl+K or Cmd+K. */
export function CommandMenu({ action, onAction, onSignOut, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  const navigate = useNavigate()
  const { theme, toggle } = useTheme()
  const { data: projects } = useQuery('projects', listProjects)
  const [search, setSearch] = useState('')
  const [index, setIndex] = useState(0)

  useLayoutEffect(() => {
    const element = dialog.current
    const opener = document.activeElement
    element?.showModal()
    return () => {
      element?.close()
      if (opener instanceof HTMLElement) opener.focus()
    }
  }, [])

  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  const matches = ({ label, detail = '' }: Item) => words.every((word) => `${label} ${detail}`.toLowerCase().includes(word))
  const items = [
    ...(action && action.label !== 'New project' ? [{ id: 'action', group: 'This page', label: action.label, icon: action.icon ?? IconArrowRight, run: onAction }] : []),
    ...(projects ?? []).map((project) => ({
      id: project.id,
      group: 'Projects',
      label: project.title,
      detail: project.client_name,
      icon: IconFolder,
      run: () => navigate(`/projects/${project.id}`),
    })),
    { id: 'new', group: 'Go to', label: 'New project', icon: IconPlus, run: () => navigate('/projects/new') },
    ...nav.map(({ to, label, icon }) => ({ id: to, group: 'Go to', label, icon, run: () => navigate(to) })),
    { id: 'help', group: 'Go to', label: 'How okayd works', icon: IconHelpCircle, run: () => navigate('/how-it-works') },
    { id: 'theme', group: 'Account', label: theme === 'dark' ? 'Use light theme' : 'Use dark theme', icon: theme === 'dark' ? IconSun : IconMoon, run: toggle },
    { id: 'signout', group: 'Account', label: 'Sign out', icon: IconLogout, run: onSignOut },
  ].filter(matches)
  // The newest few projects, until they search.
  const limit = words.length ? 8 : 4
  const listed = items.filter((item) => item.group !== 'Projects' || items.filter(({ group }) => group === 'Projects').indexOf(item) < limit)
  const active = Math.min(index, listed.length - 1)

  function choose(item: Item | undefined) {
    if (!item) return
    onClose()
    item.run()
  }

  function move(to: number) {
    const next = (to + listed.length) % listed.length
    setIndex(next)
    document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Command menu"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="mx-auto mt-[15vh] w-[560px] max-w-none overflow-hidden rounded-card border bg-raised p-0 text-ink shadow-float transition-[opacity,transform] duration-150 backdrop:bg-scrim starting:-translate-y-2 starting:opacity-0"
    >
      <div className="flex items-center gap-3 border-b px-4">
        <IconSearch size={20} stroke={1.75} aria-hidden="true" className="shrink-0 text-muted" />
        <input
          type="text"
          role="combobox"
          aria-label="Search projects and actions"
          aria-expanded="true"
          aria-controls={`${id}-list`}
          aria-activedescendant={listed.length ? `${id}-${active}` : undefined}
          placeholder="Search projects and actions"
          autoComplete="off"
          spellCheck={false}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
            setIndex(0)
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || !['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) return
            event.preventDefault()
            if (event.key === 'Enter') choose(listed[active])
            else if (listed.length) move(active + (event.key === 'ArrowDown' ? 1 : -1))
          }}
          className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none"
        />
      </div>
      <div id={`${id}-list`} role="listbox" aria-label="Results" className="h-[360px] overflow-y-auto p-2">
        {listed.map((item, position) => (
          <div key={item.id} role="presentation">
            {item.group !== listed[position - 1]?.group && (
              <p role="presentation" className="px-3 pt-3 pb-1 text-xs font-medium text-muted">
                {item.group}
              </p>
            )}
            <div
              id={`${id}-${position}`}
              role="option"
              aria-selected={position === active}
              onPointerMove={() => position !== active && setIndex(position)}
              onClick={() => choose(item)}
              className={cx('flex h-11 cursor-pointer items-center gap-3 rounded-control px-3', position === active && 'bg-fill')}
            >
              <item.icon size={18} stroke={1.75} aria-hidden="true" className="shrink-0" />
              <span className="truncate font-medium">{item.label}</span>
              {'detail' in item && item.detail && <span className="ml-auto max-w-[40%] truncate text-xs text-muted">{item.detail}</span>}
            </div>
          </div>
        ))}
        {listed.length === 0 && <p className="px-3 py-3 text-muted">Nothing matches “{search}”. Try a project title or client name.</p>}
      </div>
    </dialog>
  )
}
