import { animate, motionValue, useReducedMotion, useTransform, type MotionValue } from 'motion/react'
import { useLayoutEffect } from 'react'

/** Small on purpose: enough to feel where you're going, never something to wait for. */
const DISTANCE = 16
const SECONDS = 0.32

type Glide = { value: MotionValue<number>; key: string; rank: number; from: 1 | -1 }

// Kept outside React, so a page that swaps its skeleton for the real thing
// carries on with the same movement instead of starting again.
const glides = new Map<string, Glide>()

/**
 * Lets content glide in when key changes: from the right when rank goes up, from
 * the left when it goes down. Put the result in a motion element's style.
 */
export function useGlide(name: string, key: string, rank: number) {
  const still = useReducedMotion() ?? false
  let glide = glides.get(name)
  if (!glide) glides.set(name, (glide = { value: motionValue(1), key, rank, from: 1 }))
  const { value } = glide

  useLayoutEffect(() => {
    const current = glides.get(name)!
    if (current.key === key) return
    current.from = rank < current.rank ? -1 : 1
    current.key = key
    current.rank = rank
    if (still) return
    current.value.jump(0)
    animate(current.value, 1, { duration: SECONDS, ease: [0.22, 1, 0.36, 1] })
  }, [name, key, rank, still])

  const x = useTransform(value, (now) => (1 - now) * DISTANCE * glides.get(name)!.from)
  const opacity = useTransform(value, [0, 0.75], [0, 1])
  return { x, opacity }
}
