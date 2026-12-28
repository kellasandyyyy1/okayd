import { IconArrowRight, IconCornerDownLeft, IconFolder, IconHelpCircle, IconLogout, IconMoon, IconPlus, IconSearch, IconSun, type Icon } from '@tabler/icons-react'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { listProjects } from '../lib/api'
import { cx } from '../lib/cx'
import { nextAction } from '../lib/flow'
import { useTheme } from '../lib/theme'
import { useQuery } from '../lib/useQuery'
import { nav, type PageAction } from './menu'

type Item = { id: string; group: string; label: string; detail?: string; /** What a project needs next. */ next?: string; icon: Icon; run: () => void }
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
  const list = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const glider = useRef<HTMLSpanElement>(null)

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
  const matches = ({ label, detail = '', next = '' }: Item) => words.every((word) => `${label} ${detail} ${next}`.toLowerCase().includes(word))
  // Projects that need something come first.
  const sorted = (projects ?? []).map((project) => ({ project, next: nextAction(project) ?? undefined })).sort((a, b) => Number(Boolean(b.next)) - Number(Boolean(a.next)))
  const items: Item[] = [
    ...(action && action.label !== 'New project' ? [{ id: 'action', group: 'This page', label: action.label, icon: action.icon ?? IconArrowRight, run: onAction }] : []),
    ...sorted.map(({ project, next }) => ({
      id: project.id,
      group: 'Projects',
      label: project.title,
      detail: project.client_name,
      next,
      icon: IconFolder,
      run: () => navigate(`/projects/${project.id}`),
    })),
    { id: 'new', group: 'Go to', label: 'New project', icon: IconPlus, run: () => navigate('/projects/new') },
    ...nav.map(({ to, label, icon }) => ({ id: to, group: 'Go to', label, icon, run: () => navigate(to) })),
    { id: 'help', group: 'Go to', label: 'How okayd works', icon: IconHelpCircle, run: () => navigate('/how-it-works') },
    { id: 'theme', group: 'Account', label: theme === 'dark' ? 'Use light theme' : 'Use dark theme', icon: theme === 'dark' ? IconSun : IconMoon, run: toggle },
    { id: 'signout', group: 'Account', label: 'Sign out', icon: IconLogout, run: onSignOut },
  ].filter(matches)
  // Only a few projects, until they search.
  const limit = words.length ? 8 : 4
  const listed = items.filter((item) => item.group !== 'Projects' || items.filter(({ group }) => group === 'Projects').indexOf(item) < limit)
  const active = Math.min(index, listed.length - 1)

  // One highlight that glides from row to row, and a list that grows and shrinks with its results.
  useLayoutEffect(() => {
    const row = document.getElementById(`${id}-${active}`)
    const mark = glider.current!
    mark.style.opacity = row ? '1' : '0'
    if (row) {
      mark.style.translate = `0 ${row.offsetTop}px`
      mark.style.height = `${row.offsetHeight}px`
    }
    list.current!.style.height = `${content.current!.offsetHeight}px`
  })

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
      className="mx-auto mt-[14vh] w-[40rem] max-w-none overflow-hidden rounded-[1.75rem] border bg-raised p-0 text-ink shadow-float transition-[opacity,scale,translate] duration-300 backdrop:bg-scrim backdrop:backdrop-blur-[6px] backdrop:transition-opacity backdrop:duration-300 starting:-translate-y-3 starting:scale-[0.97] starting:opacity-0 backdrop:starting:opacity-0"
    >
      <div className="flex items-center gap-4 border-b pr-4 pl-6">
        <IconSearch size={22} stroke={1.75} aria-hidden="true" className="shrink-0 text-muted" />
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
          className="h-18 min-w-0 flex-1 bg-transparent text-xl tracking-tight outline-none"
        />
        {search && (
          <button
            type="button"
            onClick={() => {
              setSearch('')
              setIndex(0)
              dialog.current?.querySelector('input')?.focus()
            }}
            className="h-11 rounded-full px-3 font-medium text-muted transition-colors desktop:hover:bg-fill desktop:hover:text-ink"
          >
            Clear
          </button>
        )}
      </div>
      <div ref={list} id={`${id}-list`} role="listbox" aria-label="Results" className="max-h-[min(26rem,56vh)] overflow-y-auto overscroll-contain transition-[height] duration-300">
        <div ref={content} role="presentation" className="relative p-2">
        <span ref={glider} aria-hidden="true" className="absolute inset-x-2 top-0 rounded-2xl bg-fill transition-[translate,height,opacity] duration-200" />
        {listed.map((item, position) => (
          <div key={item.id} role="presentation">
            {item.group !== listed[position - 1]?.group && (
              <p role="presentation" className="relative px-4 pt-3 pb-1.5 text-xs font-medium text-muted">
                {item.group}
              </p>
            )}
            <div
              id={`${id}-${position}`}
              role="option"
              aria-selected={position === active}
              onPointerMove={() => position !== active && setIndex(position)}
              onClick={() => choose(item)}
              className={cx('relative flex cursor-pointer items-center gap-3 px-3', item.detail ? 'h-14' : 'h-12', item.id === 'signout' && 'text-issue')}
            >
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center">
                <item.icon size={20} stroke={1.75} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{item.label}</span>
                {item.detail && <span className="block truncate text-xs text-muted">{item.detail}</span>}
              </span>
              {item.next && <span className="max-w-[45%] shrink-0 truncate text-xs text-muted">{item.next}</span>}
              <IconCornerDownLeft size={18} stroke={1.75} aria-hidden="true" className={cx('shrink-0 text-muted transition-opacity duration-200', position === active ? '' : 'opacity-0')} />
            </div>
          </div>
        ))}
        {listed.length === 0 && <p className="px-4 py-8 text-center text-pretty break-words text-muted">Nothing matches “{search}”. Try a project title or client name.</p>}
        </div>
      </div>
      <p aria-hidden="true" className="flex items-center gap-5 border-t px-6 py-3 text-xs text-muted">
        <span><Key>↑</Key> <Key>↓</Key> to move</span>
        <span><Key>Enter</Key> to open</span>
        <span className="ml-auto"><Key>Esc</Key> to close</span>
      </p>
    </dialog>
  )
}

function Key({ children }: { children: string }) {
  return <kbd className="inline-grid h-5 min-w-5 place-items-center rounded-md bg-fill px-1.5 font-sans font-medium text-ink">{children}</kbd>
}
