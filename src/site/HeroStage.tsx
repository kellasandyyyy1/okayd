import { IconCheck, IconEye, IconFileText, IconLockOpen, type Icon } from '@tabler/icons-react'
import { motion, useInView, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Kay, type KayState } from '../components/Kay'
import { cx } from '../lib/cx'
import { useLayout } from '../lib/viewport'
import { PayLogo } from './PayLogo'

const steps: { title: string; text: string; icon?: Icon; kay: KayState }[] = [
  { title: 'Brief approved', text: 'Scope and price agreed', icon: IconFileText, kay: 'wave' },
  { title: 'Preview sent', text: 'One link, no account', icon: IconEye, kay: 'uploading' },
  { title: 'Version 2 approved', text: 'Locked as the final one', icon: IconCheck, kay: 'locked' },
  { title: 'Payment confirmed', text: 'Straight to your GCash', kay: 'celebrate' },
  { title: 'Final file unlocked', text: 'Ready to download', icon: IconLockOpen, kay: 'unlocked' },
]
const LAST = steps.length - 1
const SOFT = { type: 'spring', stiffness: 170, damping: 20, mass: 0.9 } as const
const KAY = { phone: 208, tablet: 204, desktop: 344 }

/** One project going from brief to unlocked. It plays once, then Kay plays it again. */
export function HeroStage() {
  const still = useReducedMotion() ?? false
  const layout = useLayout()
  const box = useRef<HTMLDivElement>(null)
  const seen = useInView(box, { amount: 0.3 })
  const [at, setAt] = useState(still ? LAST : 0)

  useEffect(() => {
    if (still || !seen || at === LAST) return
    const timer = setTimeout(() => setAt(at + 1), 2300)
    return () => clearTimeout(timer)
  }, [still, seen, at])

  return (
    <div ref={box} className="relative mx-auto grid w-full max-w-[60rem] grid-cols-1 items-center justify-items-center tablet:grid-cols-[1fr_auto_1fr]">
      <Steps at={at} />
      <button
        type="button"
        onClick={() => setAt(0)}
        aria-label="Kay, the okayd mascot. Play the steps again"
        className="order-first rounded-[2rem] transition-[scale] duration-300 active:scale-[0.97] tablet:order-none"
      >
        <Kay state={steps[at].kay} size={KAY[layout]} />
      </button>
      {layout !== 'phone' && <Cards at={at} />}
    </div>
  )
}

function Steps({ at }: { at: number }) {
  return (
    <div aria-hidden="true" className="relative h-[13rem] w-[15rem] text-left [mask-image:linear-gradient(transparent,#000_30%,#000_70%,transparent)] tablet:h-[21rem] tablet:w-[13.25rem] desktop:w-[15rem] desktop:justify-self-end">
      {steps.map(({ title, text, icon: Glyph }, index) => {
        // Around in a loop, so there's always one above and one below.
        const offset = ((index - at + 2 + steps.length) % steps.length) - 2
        const away = Math.abs(offset)
        return (
          <motion.div
            key={title}
            initial={false}
            animate={{ y: offset * 66, scale: 1 - away * 0.1, opacity: [1, 0.55, 0.22][away] }}
            transition={offset === 2 ? { duration: 0 } : SOFT}
            className={cx('absolute inset-x-1 top-1/2 -mt-8 flex h-16 items-center gap-2.5 rounded-full bg-raised pr-4 pl-2.5 desktop:inset-x-2 desktop:gap-3 desktop:pr-5 transition-shadow duration-500', away === 0 ? 'shadow-float' : 'shadow-button')}
          >
            {Glyph ? (
              <span className={cx('grid size-11 shrink-0 tablet:size-9 desktop:size-11 place-items-center rounded-full transition-colors duration-500', away === 0 ? (index === LAST ? 'bg-paid text-on-ink' : 'bg-ink text-on-ink') : 'bg-fill text-muted')}>
                <Glyph size={20} stroke={1.75} />
              </span>
            ) : (
              <PayLogo way="gcash" className="size-11 shadow-button tablet:size-9 desktop:size-11" />
            )}
            <span className="grid min-w-0 leading-snug">
              <span className="truncate font-medium">{title}</span>
              <span className="truncate text-xs text-muted">{text}</span>
            </span>
          </motion.div>
        )
      })}
    </div>
  )
}

function Cards({ at }: { at: number }) {
  const approved = at >= 2
  const paid = at >= 3
  return (
    <div aria-hidden="true" className="relative h-[21rem] w-[12rem] text-left desktop:w-[17rem] desktop:justify-self-start">
      {/* The way through a project, drawn as it goes. */}
      <svg viewBox="0 0 272 336" fill="none" strokeLinecap="round" className="absolute inset-0 size-full overflow-visible">
        <path d={THREAD} className="stroke-line" strokeWidth="1.5" />
        <motion.path d={THREAD} className="stroke-paid" strokeWidth="1.75" initial={false} animate={{ pathLength: at / LAST, opacity: at ? 1 : 0 }} transition={{ pathLength: SOFT, opacity: { duration: 0.2 } }} />
      </svg>
      <motion.div initial={false} animate={{ rotate: approved ? -9 : -13, y: approved ? 0 : 8 }} transition={SOFT} className="absolute top-3 left-6 w-[10.5rem] rounded-[1.5rem] bg-raised p-2.5 shadow-float desktop:left-12">
        <svg viewBox="0 0 160 100" className="w-full rounded-[1rem]">
          <path fill="#0f3d3e" d="M0 0h160v100H0z" />
          <circle cx="116" cy="44" r="32" fill="#f2c14e" />
          <path stroke="#f2c14e" strokeWidth="9" strokeLinecap="round" d="M17 40h42M17 58h28" />
        </svg>
        <State done={approved} title="Version 2" before="In review" after="Approved" />
      </motion.div>
      <motion.div initial={false} animate={{ rotate: paid ? 11 : 16, y: paid ? 0 : 10 }} transition={SOFT} className="absolute top-[10.5rem] left-1 w-[9.5rem] rounded-[1.5rem] bg-raised p-4 shadow-float desktop:left-3 desktop:w-[10.5rem]">
        <p className="flex items-center gap-1.5 pb-1 text-xs text-muted">
          <PayLogo way="gcash" className="size-6 shadow-button" />
          GCash
        </p>
        <p className="text-2xl font-medium tracking-tight tabular-nums">₱12,000</p>
        <State done={paid} title="" before="Waiting" after="Confirmed" />
      </motion.div>
    </div>
  )
}

const THREAD = 'M150 6C236 10 276 74 262 132C250 184 176 196 172 164C168 134 240 146 250 214C256 256 246 296 226 326'

function State({ done, title, before, after }: { done: boolean; title: string; before: string; after: string }) {
  return (
    <p className={cx('flex items-center justify-between gap-2 pt-2 text-xs font-medium whitespace-nowrap', title && 'px-1.5 pb-0.5')}>
      {title}
      <span className={cx('rounded-full px-2 py-0.5 transition-colors duration-500', done ? 'bg-paid-fill text-paid' : 'bg-fill text-muted')}>{done ? after : before}</span>
    </p>
  )
}
