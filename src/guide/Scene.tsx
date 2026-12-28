import { IconCheck, IconDownload, IconLink, IconLock, IconMessage } from '@tabler/icons-react'
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from 'motion/react'
import { useEffect, type ReactNode } from 'react'
import { Badge } from '../components/Badge'
import { cx } from '../lib/cx'
import { story } from './story'

// Springs, so things arrive with a little give. Fades stay plain: past their end they'd flicker. No blur: it made slower computers stutter.
const SOFT = { type: 'spring', stiffness: 210, damping: 16, mass: 0.9 } as const
const LIVELY = { type: 'spring', stiffness: 420, damping: 17, mass: 0.8 } as const
const FADE = { duration: 0.35, ease: [0.22, 1, 0.36, 1] } as const

/** A small picture of each step. The words beside it say the same, so screen readers skip it. */
export function Scene({ at }: { at: number }) {
  const Picture = pictures[at]
  return (
    <div aria-hidden="true" className="grid h-56 place-items-center text-left text-ink select-none @2xl:h-64">
      {/* Both share one place: the old picture lifts away while the new one comes up from under it. */}
      <AnimatePresence initial={false}>
        <motion.div
          key={at}
          initial={{ opacity: 0, y: 44, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -30, scale: 0.94, transition: { duration: 0.2, ease: [0.4, 0, 1, 1] } }}
          transition={{ ...SOFT, opacity: FADE }}
          className="col-start-1 row-start-1 w-full max-w-[21.25rem]"
        >
          <Picture />
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

const pictures = [Brief, Preview, Comments, Pay, Unlock]

/** Lands a moment after the rest: the thing the step is about. */
function Late({ delay = 0.4, className, children }: { delay?: number; className?: string; children: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.7, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ ...LIVELY, delay, opacity: { ...FADE, delay } }} className={className}>
      {children}
    </motion.div>
  )
}

function Tile({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('rounded-card bg-raised shadow-float', className)}>{children}</div>
}

/** order: rows follow each other in. */
function Row({ label, order, children }: { label: string; order: number; children: ReactNode }) {
  const delay = 0.1 + order * 0.07
  return (
    <div className="border-t px-4">
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SOFT, delay, opacity: { ...FADE, delay } }} className="flex h-11 items-center justify-between gap-3">
        <span className="text-muted">{label}</span>
        <span className="flex items-center gap-1.5 font-medium tabular-nums">{children}</span>
      </motion.div>
    </div>
  )
}

function Brief() {
  return (
    <Tile>
      <div className="flex h-14 items-center justify-between gap-3 px-4">
        <span className="font-semibold">Café opening poster</span>
        <Late>
          <Badge status="paid">Approved</Badge>
        </Late>
      </div>
      <Row label="You’ll deliver" order={0}>1 poster</Row>
      <Row label="Deadline" order={1}>In 7 days</Row>
      <Row label="Price" order={2}>
        <IconLock size={16} stroke={1.75} className="text-muted" />
        ₱8,500
      </Row>
    </Tile>
  )
}

function Poster({ marked, tagline = true, className }: { marked?: boolean; tagline?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 340 200" preserveAspectRatio="xMidYMid slice" className={cx('block w-full', className)}>
      <rect width="340" height="200" fill="#0f3d3e" />
      <circle cx="244" cy="96" r="62" fill="#f2c14e" />
      <g fill="#f2c14e" fontWeight="700" fontSize="36" letterSpacing="-1">
        <text x="26" y="94">Sunny</text>
        <text x="26" y="130">Café</text>
      </g>
      {tagline && (
        <text x="27" y="168" fill="#f2c14e" fontSize="12">
          Opening Saturday
        </text>
      )}
      {marked && (
        <g fill="#fff" fillOpacity="0.4" fontSize="13" fontWeight="600" transform="rotate(-20 170 100)">
          {[20, 75, 130, 185].map((y, row) => (
            <text key={y} x={row % 2 ? -30 : 10} y={y} xmlSpace="preserve">
              {'Preview        Preview        Preview        Preview'}
            </text>
          ))}
        </g>
      )}
    </svg>
  )
}

function Preview() {
  return (
    <div className="relative pb-5">
      <Tile className="overflow-hidden">
        <Poster marked />
      </Tile>
      <Late className="absolute inset-x-0 bottom-0 flex justify-center">
        <span className="flex h-10 items-center gap-2 rounded-full bg-raised px-4 font-medium shadow-float">
          <IconLink size={18} stroke={1.75} />
          Private link
        </span>
      </Late>
    </div>
  )
}

function Comments() {
  return (
    <div className="relative pb-6">
      <Tile className="overflow-hidden">
        <Poster tagline={false} />
      </Tile>
      <Late delay={0.3} className="absolute top-[24%] left-[37%]">
        <span className="grid size-8 place-items-center rounded-full border-2 border-on-ink bg-ink text-on-ink shadow-float">
          <IconMessage size={16} stroke={1.75} />
        </span>
      </Late>
      <Late delay={0.55} className="absolute right-3 bottom-0 left-12">
        <Tile className="rounded-tl-sm px-4 py-3">
          <span className="block text-xs text-muted">Your client</span>
          <span className="block font-medium">Can the name be bigger?</span>
        </Tile>
      </Late>
    </div>
  )
}

/** Counts up to the price and eases into it. */
function Amount() {
  const still = useReducedMotion()
  const value = useMotionValue(still ? 8500 : 0)
  const text = useTransform(value, (now) => `₱${Math.round(now).toLocaleString('en-PH')}`)
  useEffect(() => {
    if (still) return
    const counting = animate(value, 8500, { duration: 1.1, delay: 0.1, ease: [0.16, 1, 0.3, 1] })
    return () => counting.stop()
  }, [still, value])
  return <motion.span className="text-3xl font-semibold tracking-tight tabular-nums">{text}</motion.span>
}

function Pay() {
  return (
    <Tile>
      <div className="grid gap-1 px-4 pt-4 pb-3">
        <span className="text-muted">Paid straight to you</span>
        <Amount />
      </div>
      <Row label="Sent with" order={1}>GCash</Row>
      <Row label="Receipt" order={2}>
        <Late delay={0.6}>
          <Badge status="waiting">Check it arrived</Badge>
        </Late>
      </Row>
    </Tile>
  )
}

function Unlock() {
  return (
    <Tile className="overflow-hidden">
      <Poster tagline={false} className="h-32" />
      <div className="flex h-16 items-center gap-3 px-4">
        <Late>
          <span className="grid size-10 place-items-center rounded-full bg-paid-fill text-paid">
            <IconCheck size={20} stroke={2} />
          </span>
        </Late>
        <span className="min-w-0 flex-1 leading-snug">
          <span className="block font-medium">Final file unlocked</span>
          <span className="block text-xs text-muted">poster-final.png</span>
        </span>
        <IconDownload size={20} stroke={1.75} />
      </div>
    </Tile>
  )
}

/** How full one part of the bar is. The open one follows progress, when there is any. */
function Fill({ index, at, progress, className }: { index: number; at: number; progress?: MotionValue<number>; className: string }) {
  const full = useMotionValue(index < at || (index === at && !progress) ? 1 : 0)
  useEffect(() => {
    if (index === at && progress) return progress.on('change', (now) => full.set(now))
    const filling = animate(full, index <= at ? 1 : 0, { type: 'spring', stiffness: 180, damping: 27 })
    return () => filling.stop()
  }, [index, at, progress, full])
  return <motion.span style={{ scaleX: full }} className={cx('block h-full origin-left rounded-full', className)} />
}

/** The five steps as a bar. Each part opens its step. */
export function StoryBar({ at, onPick, progress, className, dark }: { at: number; onPick: (at: number) => void; progress?: MotionValue<number>; className?: string; dark?: boolean }) {
  return (
    <ol aria-label="Steps" className={cx('flex gap-2 max-[359px]:gap-1', className)}>
      {story.map(({ label }, index) => (
        <li key={label} className="min-w-fit flex-auto">
          <button
            type="button"
            aria-current={index === at ? 'step' : undefined}
            onClick={() => onPick(index)}
            className={cx(
              'grid h-11 w-full min-w-11 content-center gap-2 rounded-control text-left text-[12px] font-medium max-[374px]:tracking-tighter transition-colors',
              dark ? 'outline-stage-ink' : '',
              index === at ? (dark ? 'text-stage-ink' : 'text-ink') : dark ? 'text-stage-muted desktop:hover:text-stage-ink' : 'text-muted desktop:hover:text-ink',
            )}
          >
            <span aria-hidden="true" className={cx('h-1 overflow-hidden rounded-full', dark ? 'bg-stage-fill' : 'bg-fill')}>
              <Fill index={index} at={at} progress={progress} className={dark ? 'bg-stage-ink' : 'bg-ink'} />
            </span>
            {label}
          </button>
        </li>
      ))}
    </ol>
  )
}
