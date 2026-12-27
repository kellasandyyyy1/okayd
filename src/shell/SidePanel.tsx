import { IconArrowsDiagonal, IconArrowsDiagonalMinimize2 } from '@tabler/icons-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { IconButton } from '../components/Button'
import { Panel } from '../components/Panel'
import { cx } from '../lib/cx'
import type { SidePanelState } from './usePanel'

type Props = { title: string; panel: SidePanelState; footer?: ReactNode; children: ReactNode }

/** Tablet and desktop: comments next to the page. Drag its edge to resize it, or let it fill the page. */
export function SidePanel({ title, panel, footer, children }: Props) {
  const { full, setFull, frame } = panel
  return (
    <aside aria-label={title} className="min-h-0 min-w-0">
      <div ref={frame} className={full ? 'absolute inset-0 z-2 desktop:left-60 desktop:border-l' : 'relative h-full border-t tablet:landscape:border-t-0 tablet:landscape:border-l desktop:border-t-0 desktop:border-l'}>
        <Panel
          title={title}
          wide={full}
          footer={footer}
          actions={<IconButton icon={full ? IconArrowsDiagonalMinimize2 : IconArrowsDiagonal} label={full ? 'Exit full screen' : 'Full screen'} onClick={() => void setFull(!full)} />}
        >
          {children}
        </Panel>
        {!full && <Edge title={title} panel={panel} />}
      </div>
    </aside>
  )
}

/** The edge between the page and the panel: drag it, use the arrow keys, or double-click to go back. */
function Edge({ title, panel }: { title: string; panel: SidePanelState }) {
  const { place, resize, size, frame } = panel
  const below = place === 'below'
  const drag = useRef<{ from: number; size: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  const [share, setShare] = useState(40)

  const span = () => {
    const box = frame.current!.getBoundingClientRect()
    return Math.round(below ? box.height : box.width)
  }
  // Written straight to the page while dragging, so it keeps up with the finger.
  const show = (px: number) => frame.current!.closest<HTMLElement>('[data-shell]')!.style.setProperty('--panel', `${px}px`)

  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect: box }]) => setShare(Math.round((below ? box.height / window.innerHeight : box.width / window.innerWidth) * 100)))
    observer.observe(frame.current!)
    return () => observer.disconnect()
  }, [below, frame])

  function step(by: number) {
    show(span() + by)
    resize(span()) // what it was allowed to become
  }

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={`Resize ${title.toLowerCase()}`}
      aria-orientation={below ? 'horizontal' : 'vertical'}
      aria-valuenow={share}
      aria-valuemin={0}
      aria-valuemax={100}
      title="Drag to resize"
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { from: below ? event.clientY : event.clientX, size: span() }
        setDragging(true)
      }}
      onPointerMove={(event) => {
        if (!drag.current) return
        show(drag.current.size + drag.current.from - (below ? event.clientY : event.clientX))
      }}
      onLostPointerCapture={(event) => {
        if (drag.current && (below ? event.clientY : event.clientX) !== drag.current.from && span() !== drag.current.size) resize(span())
        drag.current = null
        setDragging(false)
      }}
      onDoubleClick={() => resize(undefined)}
      onKeyDown={(event) => {
        const by = { [below ? 'ArrowUp' : 'ArrowLeft']: 32, [below ? 'ArrowDown' : 'ArrowRight']: -32 }[event.key]
        if (event.key === 'Home' && size) resize(undefined)
        if (!by) return
        event.preventDefault()
        step(by)
      }}
      className={cx('group absolute z-1 grid touch-none place-items-center outline-none select-none', below ? 'inset-x-0 top-0 mx-auto h-11 w-24 cursor-row-resize' : 'inset-y-0 -left-[7px] w-3.5 cursor-col-resize')}
    >
      {/* Easy to catch with a finger: 44px across the middle, inside the margins on both sides. */}
      {!below && <span aria-hidden="true" className="absolute top-1/2 left-1/2 h-24 w-11 -translate-1/2 desktop:hidden" />}
      {!below && <span aria-hidden="true" className={cx('absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-ink transition-opacity duration-200', dragging ? 'opacity-100' : 'opacity-0 desktop:group-hover:opacity-30')} />}
      <span
        aria-hidden="true"
        className={cx(
          'relative rounded-full transition-[background-color,transform] duration-200 group-focus-visible:bg-ink group-focus-visible:outline-2 group-focus-visible:outline-offset-4 group-focus-visible:outline-ink desktop:group-hover:bg-ink',
          below ? '-top-3.5 h-1 w-9' : 'h-10 w-1',
          dragging ? cx('bg-ink', below ? 'scale-x-125' : 'scale-y-125') : 'bg-control',
        )}
      />
    </div>
  )
}
