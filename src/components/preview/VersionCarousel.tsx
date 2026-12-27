import { IconCheck } from '@tabler/icons-react'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { cx } from '../../lib/cx'

type Item = { id: string; number: number }
type Props<T extends Item> = {
  /** Newest first. */
  versions: T[]
  shown: T
  approved: string | null
  onShow: (id: string) => void
  /** Hide the buttons where the versions are listed elsewhere. */
  buttons?: boolean
  children: (version: T, active: boolean) => ReactNode
}

/** Swipe the preview, or use the buttons, to change version. */
export function VersionCarousel<T extends Item>({ versions, shown, approved, onShow, buttons = true, children }: Props<T>) {
  const track = useRef<HTMLDivElement>(null)
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined)
  const index = versions.indexOf(shown)

  // Follows the shown version, wherever it was chosen. A swipe is already in place.
  const first = useRef(true)
  useLayoutEffect(() => {
    const element = track.current
    if (!element) return
    const left = index * element.clientWidth
    if (Math.abs(element.scrollLeft - left) > 2) element.scrollTo({ left, behavior: first.current ? 'instant' : 'smooth' })
    first.current = false
  }, [index, versions.length])

  // Turning the device changes the width of a slide.
  useEffect(() => {
    const element = track.current
    if (!element) return
    let width = element.clientWidth
    const observer = new ResizeObserver(() => {
      if (element.clientWidth === width) return
      width = element.clientWidth
      element.scrollTo({ left: index * width, behavior: 'instant' })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [index, versions.length])

  return (
    <div className="grid grid-cols-1 gap-3">
      {buttons && versions.length > 1 && (
        <div role="group" aria-label="Versions" className="-mx-1 flex gap-2 overflow-x-auto p-1 [scrollbar-width:none]">
          {versions.map((version) => (
            <VersionButton key={version.id} version={version} shown={version === shown} approved={version.id === approved} onShow={onShow} />
          ))}
        </div>
      )}
      <div
        // Otherwise the browser snaps back to the version that was showing before a new one.
        key={versions.length}
        ref={track}
        onScroll={(event) => {
          // scrollend would do this, but older iPhones don't have it.
          const element = event.currentTarget
          clearTimeout(settle.current)
          settle.current = setTimeout(() => {
            const version = versions[Math.round(element.scrollLeft / element.clientWidth)]
            if (element.isConnected && version && version !== shown) onShow(version.id)
          }, 120)
        }}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain card [scrollbar-width:none]"
      >
        {versions.map((version, position) => (
          <div key={version.id} inert={version !== shown} className="aspect-video max-h-[60dvh] w-full shrink-0 snap-start snap-always">
            {/* Only this version and its neighbors load. */}
            {Math.abs(position - index) <= 1 && children(version, version === shown)}
          </div>
        ))}
      </div>
    </div>
  )
}

export function VersionButton({ version, shown, approved, onShow, className }: { version: Item; shown: boolean; approved: boolean; onShow: (id: string) => void; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={shown}
      onClick={() => onShow(version.id)}
      className={cx(
        'flex h-11 shrink-0 items-center gap-1 rounded-control px-3 font-medium transition-colors',
        shown ? 'bg-fill text-ink' : 'text-muted active:bg-fill desktop:hover:bg-fill',
        className,
      )}
    >
      Version {version.number}
      {approved && <IconCheck size={16} stroke={2} role="img" aria-label="Approved" />}
    </button>
  )
}
