import { motion, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react'
import { useRef, type RefObject } from 'react'
import { cx } from '../lib/cx'

const problem = 'Feedback comes from five different chats. Nobody remembers which version was approved. The final file goes out before the money comes in.'
const answer = 'okayd keeps all of it on one page, in the right order.'
const words = [...problem.split(' ').map((text) => ({ text, ink: false })), ...answer.split(' ').map((text) => ({ text, ink: true }))]

/** How many words are on their way up at the same time. */
const WAVE = 7
const ELASTIC = { stiffness: 190, damping: 13, mass: 0.7 }

/** The words spring up one after another, as far as the page is scrolled. */
export function Problem({ page }: { page: RefObject<HTMLDivElement | null> }) {
  const still = useReducedMotion() ?? false
  const box = useRef<HTMLParagraphElement>(null)
  const { scrollYProgress } = useScroll({ container: page, target: box, offset: ['start 0.95', 'end 0.78'] })

  return (
    <p ref={box} className="relative max-w-[56rem] text-[clamp(1.5rem,3.6vw,2.75rem)] leading-[1.22] font-medium tracking-[-0.025em] text-pretty text-muted">
      <span className="sr-only">
        {problem} {answer}
      </span>
      <span aria-hidden="true">
        {words.map(({ text, ink }, index) => (
          <span key={index} className={cx(ink && 'text-ink')}>
            {still ? text : <Word text={text} index={index} progress={scrollYProgress} />}{' '}
          </span>
        ))}
      </span>
    </p>
  )
}

function Word({ text, index, progress }: { text: string; index: number; progress: MotionValue<number> }) {
  const total = words.length + WAVE
  const up = useTransform(progress, [index / total, (index + WAVE) / total], [0, 1])
  const spring = useSpring(up, ELASTIC)
  const y = useTransform(spring, (at) => `${(1 - at) * 0.7}em`)
  const rotate = useTransform(spring, (at) => (1 - at) * 5)
  const opacity = useTransform(spring, [0, 1], [0.1, 1])
  return (
    <motion.span style={{ y, rotate, opacity }} className="inline-block origin-bottom-left">
      {text}
    </motion.span>
  )
}
