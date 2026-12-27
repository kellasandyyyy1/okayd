import { useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import { useLayout, useSideBySide } from '../lib/viewport'

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
const KEY = 'okayd-panel'
// The panel's size until someone changes it. index.css has how small and large it may get.
const usual = { desktop: '360px', side: '320px', below: '40%' }

/** Beside the page on desktop, beside it on a tablet on its side, or below it on an upright one. */
export type Place = keyof typeof usual
type Sizes = Partial<Record<Place, number>>

function read(): Sizes {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Sizes
  } catch {
    return {}
  }
}

/** The comments panel: how big it is, remembered on this device, and whether it fills the page. */
export function useSidePanel() {
  const layout = useLayout()
  const wide = useSideBySide()
  const phone = layout === 'phone'
  const place: Place = layout === 'desktop' ? 'desktop' : wide ? 'side' : 'below'
  const still = useReducedMotion() ?? false
  const [sizes, setSizes] = useState(read)
  const [open, setOpen] = useState(false)
  const full = open && !phone
  const frame = useRef<HTMLDivElement>(null)
  const moving = useRef(false)

  const resize = useCallback(
    (px: number | undefined) =>
      setSizes((old) => {
        const next = { ...old, [place]: px }
        try {
          localStorage.setItem(KEY, JSON.stringify(next))
        } catch {
          // Storage is blocked: the size lasts until the page is left.
        }
        return next
      }),
    [place],
  )

  /** Swaps the layout at once, then uncovers it, so nothing inside is squeezed on the way. */
  const setFull = useCallback(
    async (next: boolean) => {
      const element = frame.current
      if (moving.current || !element) return
      moving.current = true
      const side = element.parentElement!.getBoundingClientRect()
      const swap = () => flushSync(() => setOpen(next))
      // The browser's own animations: they leave no styles behind.
      const arrive = (from: Keyframe, duration: number) => element.querySelectorAll('[data-panel-body]').forEach((part) => part.animate([from, {}], { duration, easing: EASE }))
      if (still) swap()
      else {
        if (next) swap()
        const box = element.getBoundingClientRect()
        const small = `inset(${side.top - box.top}px 0px 0px ${side.left - box.left}px)`
        const large = 'inset(0px 0px 0px 0px)'
        if (next) arrive({ opacity: 0, translate: '0 12px' }, 480)
        const moves = next ? [small, large] : [large, small]
        const cover = element.animate(
          moves.map((clipPath) => ({ clipPath })),
          { duration: next ? 420 : 280, easing: EASE, fill: 'forwards' },
        )
        await cover.finished.catch(() => {}) // left the page meanwhile
        if (!next) {
          swap()
          arrive({ opacity: 0 }, 200)
        }
        cover.cancel()
      }
      moving.current = false
    },
    [still],
  )

  useEffect(() => {
    if (!full) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]')) void setFull(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [full, setFull])

  const size = sizes[place]
  return { frame, place, full, setFull, resize, size, style: { '--panel': size ? `${size}px` : usual[place] } as CSSProperties }
}

export type SidePanelState = ReturnType<typeof useSidePanel>
