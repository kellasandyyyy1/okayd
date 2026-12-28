import { IconArrowUp, IconLoader2, IconMapPin, IconPlayerPause, IconX } from '@tabler/icons-react'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { cx } from '../../lib/cx'
import { formatTime } from '../../lib/dates'
import { useDraft } from '../../lib/useDraft'
import { useTask } from '../../lib/useTask'
import { useLayout } from '../../lib/viewport'
import { useAutoGrow } from '../useAutoGrow'
import type { Spot } from './MediaStage'

/** What a comment points at. */
export type Anchor = { spot: Spot } | { time: number } | null

type Props = {
  draftKey: string
  label: string
  placeholder: string
  sendLabel: string
  /** Shown inside the box while nothing is marked. */
  hint?: string
  anchor?: Anchor
  onClearAnchor?: () => void
  /** For videos: attach the current moment. */
  onAttachTime?: () => void
  onSend: (body: string) => Promise<void>
  field?: Ref<HTMLTextAreaElement>
}

const pill = 'flex h-8 items-center gap-1.5 rounded-full bg-fill px-3 text-xs font-medium whitespace-nowrap tabular-nums in-[.field:not(:focus-within)]:bg-surface'

/** One box to write in. It grows with the text, and Enter sends on desktop. */
export function Composer({ draftKey, label, placeholder, sendLabel, hint, anchor, onClearAnchor, onAttachTime, onSend, field }: Props) {
  const id = useId()
  const desktop = useLayout() === 'desktop'
  const { value: body, setValue: setBody, settle } = useDraft(draftKey, '')
  const [tried, setTried] = useState(false)
  const { busy, run } = useTask()
  const area = useRef<HTMLTextAreaElement>(null)
  useImperativeHandle(field, () => area.current!)

  useAutoGrow(area, body)

  const ready = body.trim() !== ''
  const missing = tried && !ready
  return (
    <form
      noValidate
      className="grid gap-1.5"
      onSubmit={async (event) => {
        event.preventDefault()
        if (busy) return
        if (!ready) {
          setTried(true)
          area.current?.focus()
          return
        }
        if (!(await run(() => onSend(body.trim())))) return
        setTried(false)
        settle('')
      }}
    >
      <label htmlFor={id} className="px-1 text-xs font-medium text-muted">
        {label}
      </label>
      <div
        data-invalid={missing || undefined}
        className="field flex cursor-text flex-wrap items-end justify-end overflow-hidden rounded-[1.375rem]"
        onClick={(event) => event.target === event.currentTarget && area.current?.focus()}
      >
        <textarea
          ref={area}
          id={id}
          rows={1}
          maxLength={2000}
          placeholder={placeholder}
          value={body}
          aria-invalid={missing || undefined}
          aria-describedby={missing ? `${id}-note` : undefined}
          enterKeyHint={desktop ? 'send' : 'enter'}
          onChange={(event) => {
            setBody(event.target.value)
            setTried(false)
          }}
          onKeyDown={(event) => {
            if (!desktop || event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
            event.preventDefault()
            if (!event.repeat) event.currentTarget.form?.requestSubmit()
          }}
          className={cx(
            'block max-h-40 min-w-0 flex-1 resize-none bg-transparent py-3 pl-4 text-base leading-5 outline-none placeholder:text-muted desktop:text-sm desktop:leading-5 [@media(max-height:480px)]:max-h-16',
            (hint || anchor || onAttachTime) && 'min-h-11 basis-full pr-4 pb-1',
          )}
        />
        {(hint || anchor || onAttachTime) && (
          <div className="flex h-11 min-w-0 flex-1 items-center pl-2">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={anchor ? 'marked' : 'unmarked'}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                transition={{ type: 'spring', stiffness: 460, damping: 26, opacity: { duration: 0.15 } }}
                style={{ originX: 0 }}
                className="min-w-0"
              >
                {anchor ? (
                  <span className={cx(pill, 'pr-0')}>
                    {'time' in anchor ? <IconPlayerPause size={14} stroke={2} aria-hidden="true" className="shrink-0" /> : <IconMapPin size={14} stroke={2} aria-hidden="true" className="shrink-0" />}
                    <span className="truncate">{'time' in anchor ? `At ${formatTime(anchor.time)}` : 'On the spot you marked'}</span>
                    <button type="button" aria-label="Remove the mark" title="Remove the mark" onClick={onClearAnchor} className="-my-1.5 -ml-2 grid size-11 shrink-0 place-items-center rounded-full text-muted transition-colors desktop:hover:text-ink">
                      <IconX size={14} stroke={2} aria-hidden="true" />
                    </button>
                  </span>
                ) : onAttachTime ? (
                  <button type="button" onClick={onAttachTime} className="group grid h-11 place-items-center rounded-full">
                    <span className={cx(pill, 'transition-transform group-active:scale-95')}>
                      <IconPlayerPause size={14} stroke={2} aria-hidden="true" />
                      Use this moment
                    </span>
                  </button>
                ) : (
                  <span className="block pl-2 text-xs text-muted">{hint}</span>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        )}
        <button
          type="submit"
          aria-label={sendLabel}
          title={sendLabel}
          aria-busy={busy || undefined}
          aria-disabled={busy || undefined}
          onMouseDown={(event) => event.preventDefault()} // keeps the box focused and the keyboard open
          className="group grid size-11 shrink-0 place-items-center rounded-full"
        >
          <span
            className={cx(
              'grid size-8 place-items-center rounded-full transition-[background-color,color,transform] duration-200 group-active:scale-90',
              ready ? 'bg-ink text-on-ink desktop:group-hover:bg-ink-hover' : 'scale-90 bg-fill text-muted',
            )}
          >
            {busy ? <IconLoader2 size={18} aria-hidden="true" className="animate-spin" /> : <IconArrowUp size={18} stroke={2.25} aria-hidden="true" />}
          </span>
        </button>
      </div>
      {missing && (
        <p id={`${id}-note`} role="alert" className="px-1 text-xs text-issue">
          Write your comment first.
        </p>
      )}
    </form>
  )
}
