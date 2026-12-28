import { IconCheck, IconMessage, IconPencil, IconReceipt, IconRepeat, IconRosetteDiscountCheck, IconTag, IconTagOff, type Icon } from '@tabler/icons-react'
import { createContext, useContext } from 'react'
import type { Notification, NotificationKind } from './types'

type Value = {
  /** undefined while loading. Newest first. */
  items?: Notification[]
  error?: string
  unread: number
  reload: () => Promise<void>
  markRead: (project?: string) => Promise<void>
}

export const NotificationsContext = createContext<Value>({ unread: 0, reload: async () => {}, markRead: async () => {} })

export function useNotifications() {
  return useContext(NotificationsContext)
}

export const noticeIcons: Record<NotificationKind, Icon> = {
  payment_sent: IconReceipt,
  changes_requested: IconPencil,
  extra_round_requested: IconRepeat,
  version_approved: IconRosetteDiscountCheck,
  brief_approved: IconCheck,
  fee_accepted: IconTag,
  fee_declined: IconTagOff,
  comment: IconMessage,
}

/** What happened, in one line. */
export function describe({ kind, times, projects: { client_name: name } }: Notification) {
  switch (kind) {
    case 'brief_approved':
      return `${name} approved the brief`
    case 'comment':
      return times === 1 ? `${name} left a comment` : `${name} left ${times} comments`
    case 'changes_requested':
      return `${name} asked for changes`
    case 'extra_round_requested':
      return `${name} wants an extra round`
    case 'fee_accepted':
      return `${name} accepted your add-on fee`
    case 'fee_declined':
      return `${name} declined your add-on fee`
    case 'version_approved':
      return `${name} approved the final version`
    case 'payment_sent':
      return `${name} sent a payment receipt`
  }
}
