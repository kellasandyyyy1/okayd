import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLayout } from '../lib/viewport'
import { CommandMenu } from './CommandMenu'
import { MenuContext, type PageAction } from './menu'
import { SignOutSheet } from './SignOutSheet'

/** Sits above the pages, so the menu stays open while one finishes loading. */
export function CommandMenuProvider({ children }: { children: ReactNode }) {
  const desktop = useLayout() === 'desktop'
  const latest = useRef<PageAction>(undefined)
  // Keeps the action as it was on opening: a row appearing at the top would move the one they're about to choose.
  const [opened, setOpened] = useState<{ action?: PageAction }>()
  const [leaving, setLeaving] = useState(false)
  const menu = useMemo(
    () => ({
      open: () => setOpened({ action: latest.current }),
      setAction: (action: PageAction | undefined) => {
        latest.current = action
      },
    }),
    [],
  )

  // Ctrl+K or Cmd+K, also while typing, but not on top of an open sheet.
  useEffect(() => {
    if (!desktop) return
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return
      event.preventDefault() // some browsers use it for their search bar
      if (event.repeat) return
      if (document.querySelector('dialog[open]')) setOpened(undefined)
      else menu.open()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [desktop, menu])

  function runAction() {
    const action = latest.current // the page may have moved on since
    if (action && action.label === opened?.action?.label) action.onClick()
  }

  return (
    <MenuContext value={menu}>
      {children}
      {opened && desktop && <CommandMenu action={opened.action} onAction={runAction} onSignOut={() => setLeaving(true)} onClose={() => setOpened(undefined)} />}
      <SignOutSheet open={leaving} onClose={() => setLeaving(false)} />
    </MenuContext>
  )
}
