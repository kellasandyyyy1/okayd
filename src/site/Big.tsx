import { IconLink, IconSendFilled } from '@tabler/icons-react'
import { useInView } from 'motion/react'
import { useRef, type ReactNode } from 'react'
import { cx } from '../lib/cx'

/**
 * A big line of the front page, in bubbly letters. `label` is what screen readers say,
 * because the letters are separate and some of them are drawings.
 */
export function Big({ as: Tag = 'h2', label, className, children }: { as?: 'h1' | 'h2'; label: string; className?: string; children: ReactNode }) {
  const box = useRef<HTMLHeadingElement>(null)
  const seen = useInView(box, { once: true, amount: 0.8 })
  return (
    <Tag ref={box} data-seen={seen || undefined} className={cx('big text-balance', className)}>
      <span className="sr-only">{label}</span>
      <span aria-hidden="true">{children}</span>
    </Tag>
  )
}

/** Words whose letters hop when the pointer passes. `loose` ones also sit a little crooked. */
export function Letters({ children, loose, className }: { children: string; loose?: boolean; className?: string }) {
  return children.split(' ').map((word, index) => (
    <span key={index}>
      {index > 0 && ' '}
      <span className={cx('inline-block whitespace-nowrap', loose && 'big-loose', className)}>
        {[...word].map((letter, at) => (
          <span key={at} className="big-letter">
            {letter}
          </span>
        ))}
      </span>
    </span>
  ))
}

/** An oval with the same bumpy edge as the letters. */
function bubbly(cx: number, cy: number, rx: number, ry: number, bumps: number) {
  const points = Array.from({ length: bumps }, (_, index) => {
    const turn = (index / bumps) * Math.PI * 2
    return `${(cx + Math.cos(turn) * rx).toFixed(1)} ${(cy + Math.sin(turn) * ry).toFixed(1)}`
  })
  const size = ((Math.PI * (rx + ry)) / bumps) * 0.56
  return `M${points[0]}${[...points.slice(1), points[0]].map((point) => `A${size.toFixed(1)} ${size.toFixed(1)} 0 0 1 ${point}`).join('')}Z`
}
const body = bubbly(46, 111, 42, 46, 15)
const eyeball = bubbly(50, 53, 46, 48, 16)

/** An “o” that is a padlock. It springs open. */
export function LockO() {
  return (
    <svg viewBox="0 0 92 160" className="big-lock inline-block align-baseline h-[0.96em] w-[0.552em] overflow-visible">
      <path d="M25 76V57a21 21 0 0 1 42 0V76" fill="none" stroke="currentColor" strokeWidth="15" strokeLinecap="round" className="big-shackle" />
      <path d={body} fill="currentColor" />
      <path d="M46 101v22" stroke="var(--surface)" strokeWidth="11" strokeLinecap="round" />
      <circle cx="46" cy="101" r="12" fill="var(--surface)" />
    </svg>
  )
}

/** “oo” as a pair of eyes that glance at the questions. */
export function Eyes() {
  return [0, 1].map((eye) => (
    <svg key={eye} viewBox="0 0 100 104" className="big-eye mx-[0.012em] inline-block align-baseline h-[0.624em] w-[0.6em]">
      <path d={eyeball} fill="currentColor" />
      <ellipse cx="50" cy="53" rx="31" ry="33" fill="var(--canvas)" />
      <circle cx="50" cy="53" r="18" fill="currentColor" className="big-pupil" />
    </svg>
  ))
}

/** A word on a soft, tilted label. */
export function Tag({ children, link }: { children: string; link?: boolean }) {
  return (
    <span className={cx('big-tag mx-[0.06em] inline-flex items-center gap-[0.14em] rounded-[0.38em] px-[0.26em] pt-[0.12em] pb-[0.14em] leading-none whitespace-nowrap text-on-ink', link ? 'bg-ink' : 'bg-paid')}>
      {link && <IconLink stroke={3} className="mt-[0.1em] size-[0.62em]" />}
      <span>
        <Letters>{children}</Letters>
      </span>
    </span>
  )
}

/** A fat arrow that shoots out to the right. */
export function Arrow() {
  return (
    <svg viewBox="0 0 150 100" className="big-arrow mx-[0.04em] inline-block h-[0.62em] w-[0.93em] overflow-visible text-paid" fill="none" stroke="currentColor" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 52H134" pathLength="1" className="big-shaft" />
      <path d="M100 16 136 52 100 88" className="big-head" />
    </svg>
  )
}

/** “Send”, taking off. */
export function Send() {
  return (
    <span className="big-send inline-block whitespace-nowrap">
      <Letters>Send</Letters>
      <IconSendFilled className="big-plane ml-[0.12em] inline-block size-[0.62em]" />
    </span>
  )
}
