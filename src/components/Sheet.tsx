import { IconArrowsDiagonal, IconArrowsDiagonalMinimize2, IconX } from '@tabler/icons-react'
import { animate, AnimatePresence, motion, useDragControls, useIsPresent, useMotionTemplate, useMotionValue, useReducedMotion, type PanInfo } from 'motion/react'
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cx } from '../lib/cx'
import { useLayout } from '../lib/viewport'
import { IconButton } from './Button'
import { PanelBody } from './Panel'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  footer?: ReactNode
  /** Phone: opens at part of the screen. Drag it up, or press the button, to fill it. */
  resizable?: boolean
  children: ReactNode
}

const PART = 65 // percent of the screen a resizable one opens at
const SETTLE = { type: 'spring', stiffness: 380, damping: 36 } as const

/** Bottom sheet on phone (drag down to close), side sheet on tablet and desktop. */
export function Sheet({ open, ...rest }: Props) {
  // Already open when the page swaps in its real content: no second slide.
  return <AnimatePresence initial={false}>{open && <OpenSheet {...rest} />}</AnimatePresence>
}

function OpenSheet({ onClose, title, footer, resizable, children }: Omit<Props, 'open'>) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const drag = useDragControls()
  const phone = useLayout() === 'phone'
  const present = useIsPresent()
  const still = useReducedMotion() ?? false

  // A resizable one follows the finger: taller going up, then lower going down.
  const sizes = Boolean(resizable) && phone
  const [full, setFull] = useState(false)
  const tall = useMotionValue(PART)
  const pull = useMotionValue(0)
  const height = useMotionTemplate`max(${tall}%, min(100%, 26rem))` // never too short to write in
  const translate = useMotionTemplate`0 ${pull}px`
  const start = useRef(PART)

  function settle(next: boolean) {
    setFull(next)
    if (still) {
      tall.jump(next ? 100 : PART)
      pull.jump(0)
      return
    }
    animate(tall, next ? 100 : PART, SETTLE)
    animate(pull, 0, SETTLE)
  }

  function pan(info: PanInfo) {
    const wanted = start.current - (info.offset.y / dialog.current!.clientHeight) * 100
    tall.set(Math.min(100, Math.max(PART, wanted)))
    pull.set((Math.max(0, PART - wanted) / 100) * dialog.current!.clientHeight)
  }

  function letGo({ velocity }: PanInfo) {
    if (pull.get() > 96 || (pull.get() > 0 && velocity.y > 500)) return onClose()
    settle(velocity.y < -400 || (velocity.y < 400 && tall.get() > (PART + 100) / 2))
  }

  useLayoutEffect(() => {
    const element = dialog.current
    const opener = document.activeElement
    element?.showModal()
    return () => {
      element?.close()
      if (opener instanceof HTMLElement) opener.focus()
    }
  }, [])

  const away = phone ? { x: 0, y: '100%' } : { x: '100%', y: 0 }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      data-leaving={present ? undefined : ''}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="visible-area m-0 flex w-full max-w-none max-h-none items-end overflow-hidden bg-transparent text-ink backdrop:bg-transparent tablet:items-stretch tablet:justify-end"
    >
      <motion.div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-scrim"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      />
      <motion.div
        data-sheet={phone ? 'bottom' : 'side'}
        initial={away}
        animate={{ x: 0, y: 0 }}
        exit={away}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        style={sizes ? { height, translate } : undefined}
        drag={phone && !sizes ? 'y' : false}
        dragControls={drag}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 1 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 96 || info.velocity.y > 500) onClose()
        }}
        className={cx(
          'relative flex min-h-0 flex-col bg-raised shadow-float',
          phone ? cx('w-full pb-[env(safe-area-inset-bottom)]', sizes ? 'max-h-full transition-[border-radius,padding] duration-300' : 'max-h-[calc(100%-48px)]', full ? 'pt-[env(safe-area-inset-top)]' : 'rounded-t-card') : 'h-full w-[400px] border-l pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)]',
        )}
      >
        <motion.header
          onPanStart={sizes ? () => (start.current = tall.get()) : undefined}
          onPan={sizes ? (_, info) => pan(info) : undefined}
          onPanEnd={sizes ? (_, info) => letGo(info) : undefined}
          onPointerDown={(event) => {
            if (phone && !sizes && !(event.target as Element).closest('button')) drag.start(event)
          }}
          className={cx('relative flex min-h-14 shrink-0 items-center justify-between gap-2 border-b py-1 pr-2 pl-4 tablet:pl-6', phone && 'touch-none pt-3')}
        >
          {phone && <span aria-hidden="true" className="absolute top-1.5 left-1/2 h-1 w-8 -translate-x-1/2 rounded-full bg-control" />}
          <h2 id={titleId} className="text-base font-semibold">
            {title}
          </h2>
          <div className="flex">
            {sizes && <IconButton icon={full ? IconArrowsDiagonalMinimize2 : IconArrowsDiagonal} label={full ? 'Exit full screen' : 'Full screen'} onClick={() => settle(!full)} />}
            <IconButton icon={IconX} label="Close" onClick={onClose} />
          </div>
        </motion.header>
        <PanelBody footer={footer}>{children}</PanelBody>
      </motion.div>
    </dialog>
  )
}
