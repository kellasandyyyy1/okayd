import { IconBell, IconBellFilled, IconFolder, IconFolderFilled, IconReceipt, IconReceiptFilled, IconSettings, IconSettingsFilled, type Icon } from '@tabler/icons-react'
import { createContext, useContext, useEffect } from 'react'

export const nav: { to: string; label: string; icon: Icon; filled: Icon }[] = [
  { to: '/', label: 'Projects', icon: IconFolder, filled: IconFolderFilled },
  { to: '/payments', label: 'Payments', icon: IconReceipt, filled: IconReceiptFilled },
  { to: '/notifications', label: 'Notifications', icon: IconBell, filled: IconBellFilled },
  { to: '/settings', label: 'Settings', icon: IconSettings, filled: IconSettingsFilled },
]

/** The page's main action, while it can be used. */
export type PageAction = { label: string; icon?: Icon; onClick: () => void }

type Menu = { open: () => void; setAction: (action: PageAction | undefined) => void }

export const MenuContext = createContext<Menu | null>(null)

/** Tells the command menu what this page can do. Returns what opens it. */
export function useCommandMenu(action: PageAction | undefined) {
  const menu = useContext(MenuContext)
  const setAction = menu?.setAction
  useEffect(() => {
    setAction?.(action)
    return () => setAction?.(undefined)
  }, [setAction, action])
  return menu?.open
}
