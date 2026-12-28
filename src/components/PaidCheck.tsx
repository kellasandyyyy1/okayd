import { useInView, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { liquidCheck, SECONDS } from './liquidCheck'

const first = liquidCheck(0)
const last = liquidCheck(60)

/** Drops run together into a coin and the tick springs out of it. Plays once, when it's in sight. */
export function PaidCheck() {
  const still = useReducedMotion() ?? false
  const svg = useRef<SVGSVGElement>(null)
  const seen = useInView(svg, { once: true, amount: 0.6 })

  useEffect(() => {
    if (still || !seen) return
    const [halo, coin, tick] = svg.current!.children
    let start: number | undefined
    let next = requestAnimationFrame(function draw(now) {
      start ??= now
      const time = (now - start) / 1000
      const shape = time < SECONDS ? liquidCheck(time) : last
      halo.setAttribute('d', shape.halo)
      coin.setAttribute('d', shape.coin)
      tick.setAttribute('d', shape.tick)
      tick.setAttribute('stroke-width', shape.pen)
      if (time < SECONDS) next = requestAnimationFrame(draw)
    })
    return () => cancelAnimationFrame(next)
  }, [still, seen])

  const shape = still ? last : first
  return (
    <svg ref={svg} viewBox="-50 -50 100 100" aria-hidden="true" className="size-28 shrink-0 overflow-visible fill-paid">
      <path d={shape.halo} className="fill-paid-fill" />
      <path d={shape.coin} />
      <path d={shape.tick} strokeWidth={shape.pen} strokeLinecap="round" strokeLinejoin="round" className="fill-none stroke-surface" />
    </svg>
  )
}
