import { createContext, useContext } from 'react'
import type { Status } from './Badge'

export type ToastInput = {
  message: string
  /** A newer toast about the same thing takes the older one's place. */
  about?: string
  status?: Status
  action?: { label: string; onClick: () => void }
}

export const ToastContext = createContext<((toast: ToastInput) => void) | null>(null)

export function useToast() {
  const show = useContext(ToastContext)
  if (!show) throw new Error('useToast needs a ToastProvider above it.')
  return show
}
