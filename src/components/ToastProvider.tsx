import { IconAlertCircle, IconCircleCheck, IconClock, IconInfoCircle, IconX } from '@tabler/icons-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cx } from '../lib/cx'
import { Button, IconButton } from './Button'
import { ToastContext, type ToastInput } from './toast'
import { placeToasts } from './toastPlace'

type Item = ToastInput & { id: number }

const looks = {
  neutral: { icon: IconInfoCircle, color: 'text-ink' },
  paid: { icon: IconCircleCheck, color: 'text-paid' },
  waiting: { icon: IconClock, color: 'text-waiting' },
  issue: { icon: IconAlertCircle, color: 'text-issue' },
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([])
  const nextId = useRef(0)
  const layer = useRef<HTMLDivElement>(null)

  const show = useCallback((toast: ToastInput) => {
    // Reopening the popover puts it above any sheet opened since.
    const element = layer.current
    if (element?.matches(':popover-open')) element.hidePopover()
    element?.showPopover()
    setItems((current) => [...current.filter((item) => !toast.about || item.about !== toast.about).slice(-2), { ...toast, id: nextId.current++ }])
  }, [])
  const dismiss = useCallback((id: number) => setItems((current) => current.filter((item) => item.id !== id)), [])

  const showing = items.length > 0
  useLayoutEffect(() => (showing && layer.current ? placeToasts(layer.current) : undefined), [showing])

  return (
    <ToastContext value={show}>
      {children}
      <div
        ref={layer}
        popover="manual"
        role="status"
        className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+4rem)] bottom-auto m-0 mx-auto w-[calc(100%-32px)] max-w-96 bg-transparent pt-2 text-ink desktop:top-auto desktop:bottom-4"
      >
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <Toast key={item.id} item={item} onDismiss={dismiss} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext>
  )
}

function Toast({ item, onDismiss }: { item: Item; onDismiss: (id: number) => void }) {
  const [held, setHeld] = useState(false)
  const { icon: Glyph, color } = looks[item.status ?? 'neutral']
  const stays = item.status === 'issue' // problems wait for the person

  useEffect(() => {
    if (held || stays) return
    const timer = setTimeout(() => onDismiss(item.id), 5000)
    return () => clearTimeout(timer)
  }, [held, stays, item.id, onDismiss])

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className="pointer-events-auto mb-2 flex items-center gap-3 rounded-card border bg-raised py-1 pr-1 pl-4 shadow-float"
    >
      <Glyph size={20} stroke={1.75} aria-hidden="true" className={cx('shrink-0', color)} />
      <p className="my-2 line-clamp-3 min-w-0 flex-1 text-sm break-words">{item.message}</p>
      {item.action && (
        <Button
          variant="ghost"
          className="-mx-3 shrink-0"
          onClick={() => {
            item.action?.onClick()
            onDismiss(item.id)
          }}
        >
          {item.action.label}
        </Button>
      )}
      <IconButton icon={IconX} label="Dismiss" onClick={() => onDismiss(item.id)} />
    </motion.div>
  )
}
