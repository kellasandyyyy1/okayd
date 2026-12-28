import { IconCheck, IconMapPin, IconMessage, IconPlayerPlay } from '@tabler/icons-react'
import { AnimatePresence, motion } from 'motion/react'
import { useLayoutEffect, useRef } from 'react'
import { cx } from '../../lib/cx'
import { formatAgo, formatDateTime, formatTime } from '../../lib/dates'
import type { Comment } from '../../lib/types'

type Props = {
  comments: Comment[]
  versions: { id: string; number: number }[]
  /** Whose screen this is. Their own comments sit on the right. */
  me: Comment['author']
  /** What to call the other person. */
  other: string
  empty: string
  picked?: string
  onPick: (comment: Comment) => void
  /** Leave out to only show what's done. */
  onResolve?: (comment: Comment, resolved: boolean) => void
}

const TOGETHER = 10 * 60 * 1000
const SPRING = { type: 'spring', stiffness: 380, damping: 26 } as const

/** The conversation, oldest first, with a heading wherever it moves to another version. */
export function CommentList({ comments, versions, me, other, empty, picked, onPick, onResolve }: Props) {
  const list = useRef<HTMLOListElement>(null)
  const last = comments.at(-1)
  const seen = useRef<string>(undefined)

  // Opens at the newest, or at the one chosen on the picture. After that it only follows someone who is at the end.
  useLayoutEffect(() => {
    const newest = list.current?.lastElementChild as HTMLElement | null | undefined
    const scroller = list.current?.closest('[data-toast-area]')
    const first = seen.current === undefined
    if (seen.current === last?.id) return
    seen.current = last?.id ?? ''
    if (!newest || !scroller || (first && picked)) return
    const left = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight
    if (first) scroller.scrollTop = scroller.scrollHeight
    else if (last?.author === me || left < newest.offsetHeight + 120) scroller.scrollTo({ top: scroller.scrollHeight, behavior: glide() })
  }, [last?.id, last?.author, me, picked])

  useLayoutEffect(() => {
    if (picked) list.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', behavior: glide() })
  }, [picked])

  // Someone reading the newest stays there while the panel is resized or the keyboard opens.
  const some = comments.length > 0
  useLayoutEffect(() => {
    const scroller = list.current?.closest<HTMLElement>('[data-toast-area]')
    if (!some || !scroller) return
    const size = () => `${scroller.clientWidth} ${scroller.clientHeight}`
    let before = size()
    let atEnd = true
    const look = () => {
      if (size() === before) atEnd = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 24
    }
    const observer = new ResizeObserver(() => {
      if (size() === before) return
      before = size()
      if (atEnd) scroller.scrollTop = scroller.scrollHeight
    })
    look()
    scroller.addEventListener('scroll', look, { passive: true })
    observer.observe(scroller)
    return () => {
      scroller.removeEventListener('scroll', look)
      observer.disconnect()
    }
  }, [some])

  if (!some) {
    return (
      <div className="grid justify-items-center gap-3 py-10 text-center">
        <span aria-hidden="true" className="grid size-12 place-items-center rounded-full bg-fill">
          <IconMessage size={24} stroke={1.75} />
        </span>
        <p className="max-w-[28ch] text-pretty text-muted">{empty}</p>
      </div>
    )
  }

  return (
    <ol ref={list} className="grid grid-cols-1">
      <AnimatePresence initial={false}>
        {comments.map((comment, index) => {
          const before = comments[index - 1]
          const moved = !before || before.version_id !== comment.version_id
          const joined = !moved && follows(before, comment)
          const after = comments[index + 1]
          const ends = !after || after.version_id !== comment.version_id || !follows(comment, after)
          const mine = comment.author === me
          const version = versions.find((item) => item.id === comment.version_id)
          return (
            <motion.li
              key={comment.id}
              aria-current={comment.id === picked || undefined}
              initial={{ opacity: 0, y: 16, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ ...SPRING, opacity: { duration: 0.2 } }}
              style={{ originX: mine ? 1 : 0, originY: 1 }}
              className={cx('relative grid min-w-0 scroll-my-4', mine ? 'justify-items-end' : 'justify-items-start', index > 0 && (joined ? 'pt-1' : 'pt-4'))}
            >
              {moved && <h3 className={cx('justify-self-center pb-3 text-xs font-medium text-muted', index > 0 && 'pt-3')}>{version ? `Version ${version.number}` : 'Brief'}</h3>}
              {joined ? (
                <span className="sr-only">{mine ? 'You' : other}</span>
              ) : (
                <p className="flex max-w-full items-baseline gap-2 px-1 pb-1.5 text-xs text-muted">
                  <span className={cx('min-w-0 truncate font-medium text-ink', mine && 'sr-only')}>{mine ? 'You' : other}</span>
                  <time dateTime={comment.created_at} title={formatDateTime(comment.created_at)} className="shrink-0 tabular-nums">
                    {formatAgo(comment.created_at)}
                  </time>
                </p>
              )}
              <Bubble comment={comment} mine={mine} ends={ends} picked={comment.id === picked} onPick={onPick} onResolve={mine ? undefined : onResolve} />
            </motion.li>
          )
        })}
      </AnimatePresence>
    </ol>
  )
}

function follows(before: Comment, comment: Comment) {
  return before.author === comment.author && Date.parse(comment.created_at) - Date.parse(before.created_at) < TOGETHER
}

function glide(): ScrollBehavior {
  return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
}

type BubbleProps = Pick<Props, 'onPick' | 'onResolve'> & { comment: Comment; mine: boolean; ends: boolean; picked: boolean }

function Bubble({ comment, mine, ends, picked, onPick, onResolve }: BubbleProps) {
  const spot = comment.time_ms !== null || comment.pin_x !== null
  const done = comment.resolved_at !== null
  const Mark = comment.time_ms !== null ? IconPlayerPlay : IconMapPin
  return (
    <div
      className={cx(
        'max-w-[min(88%,56ch)] min-w-0 rounded-[1.125rem] border px-3.5 py-2.5 transition-[border-color,box-shadow] duration-300',
        mine ? 'bg-fill' : 'bg-surface shadow-[var(--card-shadow)]',
        ends && (mine ? 'rounded-br-md' : 'rounded-bl-md'),
        picked ? 'border-ink shadow-[0_0_0_1px_var(--ink)]' : mine ? 'border-transparent' : 'border-line',
      )}
    >
      <p className={cx('leading-relaxed break-words whitespace-pre-line transition-colors duration-300', done && 'text-muted')}>{comment.body}</p>
      {(spot || onResolve || done) && (
        // The buttons are 44px to the finger and 32px to the eye.
        <div className="-mx-1.5 -mb-1.5 flex flex-wrap items-center gap-x-1">
          {spot && (
            <button type="button" onClick={() => onPick(comment)} className="group grid h-11 place-items-center rounded-full text-xs font-medium tabular-nums">
              <span className={cx('flex h-8 items-center gap-1.5 rounded-full px-3 transition-transform group-active:scale-95 desktop:group-hover:bg-ink desktop:group-hover:text-on-ink', mine ? 'bg-surface' : 'bg-fill')}>
                <Mark size={14} stroke={2} aria-hidden="true" />
                {comment.time_ms !== null ? `Go to ${formatTime(comment.time_ms)}` : 'Show the spot'}
              </span>
            </button>
          )}
          {onResolve ? (
            <button type="button" aria-label={done ? 'Done, reopen' : undefined} title={done ? 'Reopen' : undefined} onClick={() => onResolve(comment, !done)} className="group grid h-11 place-items-center rounded-full text-xs font-medium">
              <span className="flex h-8 items-center gap-2 rounded-full px-2 transition-[background-color,transform] group-active:scale-95 desktop:group-hover:bg-fill">
                <Tick done={done} />
                {done ? 'Done' : 'Mark as done'}
              </span>
            </button>
          ) : (
            done && (
              <span className="flex h-11 items-center gap-2 px-2 text-xs font-medium">
                <Tick done />
                Done
              </span>
            )
          )}
        </div>
      )}
    </div>
  )
}

function Tick({ done }: { done: boolean }) {
  return (
    <span aria-hidden="true" className={cx('relative grid size-[1.125rem] shrink-0 place-items-center rounded-full border-[1.5px] transition-colors', done ? 'border-ink' : 'border-control')}>
      <motion.span initial={false} animate={{ scale: done ? 1 : 0 }} transition={{ type: 'spring', stiffness: 520, damping: 22 }} className="absolute -inset-px grid place-items-center rounded-full bg-ink text-on-ink">
        <IconCheck size={12} stroke={3} />
      </motion.span>
    </span>
  )
}
