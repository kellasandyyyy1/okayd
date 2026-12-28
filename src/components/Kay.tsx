import { useEffect, useId, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import '../lib/kay.js'
import { useTheme } from '../lib/theme'
import { useLayout } from '../lib/viewport'

export type KayState = 'idle' | 'wave' | 'private' | 'thinking' | 'uploading' | 'waiting' | 'attention' | 'celebrate' | 'locked' | 'unlocked' | 'error' | 'sleeping'
type Tone = 'white' | 'black'
type Mascot = { set: (state: KayState) => void; tone: (tone: Tone) => void; destroy: () => void }

declare global {
  interface Window {
    Kay: new (canvas: HTMLCanvasElement, options: { state: KayState; tone: Tone }) => Mascot
  }
}

const sizes = { phone: 80, tablet: 116, desktop: 128 }

// One Kay per screen: the last one placed shows, so a sheet's Kay takes over
// from the page behind it. The others keep their space.
let placed: string[] = []
const listeners = new Set<() => void>()
function place(change: (ids: string[]) => string[]) {
  placed = change(placed)
  listeners.forEach((notify) => notify())
}
function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

type Props = {
  state?: KayState
  /** Follows the theme unless it sits on something else. */
  tone?: Tone
  /** In pixels. Each layout has its own when left out. */
  size?: number
}

/** The mascot. It only repeats what the text on the page already says. */
export function Kay({ state = 'idle', tone, size }: Props) {
  const id = useId()
  const layout = useLayout()
  const { theme } = useTheme()
  const shown = useSyncExternalStore(subscribe, () => placed.at(-1) === id)
  useLayoutEffect(() => {
    place((ids) => [...ids, id])
    return () => place((ids) => ids.filter((other) => other !== id))
  }, [id])

  const side = size ?? sizes[layout]
  return (
    <span aria-hidden="true" className="block shrink-0" style={{ width: side, height: side }}>
      {shown && <Drawing state={state} tone={tone ?? (theme === 'dark' ? 'white' : 'black')} />}
    </span>
  )
}

function Drawing({ state, tone }: { state: KayState; tone: Tone }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const kay = useRef<Mascot>(undefined)
  const first = useRef({ state, tone })

  useEffect(() => {
    const mascot = new window.Kay(canvas.current!, first.current)
    kay.current = mascot
    return () => mascot.destroy()
  }, [])
  // Also right after it appears, which plays the state's own movement once.
  useEffect(() => kay.current?.set(state), [state])
  useEffect(() => kay.current?.tone(tone), [tone])

  return <canvas ref={canvas} aria-hidden="true" data-kay={state} className="block size-full" />
}
