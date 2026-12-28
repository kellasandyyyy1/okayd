import { IconPlayerPause, IconPlayerPlay } from '@tabler/icons-react'
import { animate, motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Logo } from '../../components/Logo'
import { Scene, StoryBar } from '../../guide/Scene'
import { story } from '../../guide/story'

const SECONDS = 5
const TILT = 7 // degrees, at the panel's edge

// Kept between Sign in and Create account, which each draw this again.
let last = 0

/** The dark side of the sign-in page: a sample project moving through its steps. */
export function AuthStory() {
  const still = useReducedMotion() ?? false
  const [at, setAt] = useState(last)
  // paused holds the bar where it was. picked shows a step they chose, with its part full.
  const [mode, setMode] = useState<'playing' | 'paused' | 'picked'>(still ? 'picked' : 'playing')
  const playing = mode === 'playing'
  // How much of the open step's time has passed. The bar shows it, and the end of it opens the next step.
  const progress = useMotionValue(0)
  const shown = useRef(-1)

  useEffect(() => {
    last = at
    if (shown.current !== at) progress.set(0)
    shown.current = at
    if (mode === 'paused') return
    const running = animate(progress, 1, mode === 'playing' ? { duration: SECONDS * (1 - progress.get()), ease: 'linear', onComplete: () => setAt((at + 1) % story.length) } : { duration: 0.6, ease: [0.22, 1, 0.36, 1] })
    return () => running.stop()
  }, [at, mode, progress])

  // The picture leans toward the mouse and swings back when it leaves.
  const rotateX = useSpring(0, { stiffness: 120, damping: 12 })
  const rotateY = useSpring(0, { stiffness: 120, damping: 12 })
  function lean(event: PointerEvent<HTMLDivElement>) {
    if (still || event.pointerType !== 'mouse') return
    const box = event.currentTarget.getBoundingClientRect()
    rotateY.set(((event.clientX - box.left) / box.width - 0.5) * 2 * TILT)
    rotateX.set((0.5 - (event.clientY - box.top) / box.height) * 2 * TILT)
  }
  function rest() {
    rotateX.set(0)
    rotateY.set(0)
  }

  return (
    <div onPointerMove={lean} onPointerLeave={rest} className="flex h-full flex-col justify-between gap-6 overflow-hidden rounded-3xl bg-stage p-6 text-stage-ink desktop:p-10">
      <Logo />
      <div className="mx-auto w-full max-w-[28.75rem] desktop:[@media(min-height:800px)]:scale-125 [@media(max-height:639px)]:hidden">
        <motion.div style={{ rotateX, rotateY, transformPerspective: 900 }}>
          <Scene at={at} />
        </motion.div>
      </div>
      <div className="grid w-full max-w-[32.5rem] gap-5">
        <div className="grid gap-2">
          <p className="text-3xl font-semibold tracking-tight text-balance desktop:text-4xl">Approved, paid, unlocked.</p>
          <div className="grid">
            {story.map(({ label, text }, index) => (
              <motion.p
                key={label}
                initial={false}
                animate={index === at ? 'open' : index < at ? 'before' : 'after'}
                variants={{
                  open: { opacity: 1, y: 0, visibility: 'visible', transition: { type: 'spring', stiffness: 210, damping: 22, delay: 0.12, opacity: { duration: 0.4, delay: 0.12 }, visibility: { duration: 0 } } },
                  before: { opacity: 0, y: -12, transition: { duration: 0.18 }, transitionEnd: { visibility: 'hidden' } },
                  after: { opacity: 0, y: 16, transition: { duration: 0.18 }, transitionEnd: { visibility: 'hidden' } },
                }}
                className="col-start-1 row-start-1 text-base text-pretty text-stage-muted"
              >
                {text}
              </motion.p>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <StoryBar
            dark
            at={at}
            progress={progress}
            onPick={(to) => {
              setMode('picked') // they're reading at their own pace now
              setAt(to)
            }}
            className="flex-1"
          />
          <motion.button
            type="button"
            aria-label={playing ? 'Pause' : 'Play'}
            whileTap={{ scale: 0.85 }}
            transition={{ type: 'spring', stiffness: 420, damping: 15 }}
            onClick={() => {
              if (!playing && progress.get() > 0.99) progress.set(0) // a full turn for this step
              setMode(playing ? 'paused' : 'playing')
            }}
            className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-stage-muted outline-stage-ink transition-colors active:bg-stage-fill desktop:hover:bg-stage-fill desktop:hover:text-stage-ink"
          >
            {playing ? <IconPlayerPause size={20} stroke={1.75} aria-hidden="true" /> : <IconPlayerPlay size={20} stroke={1.75} aria-hidden="true" />}
          </motion.button>
        </div>
      </div>
    </div>
  )
}
