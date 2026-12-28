import { IconExternalLink } from '@tabler/icons-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { Skeleton } from '../Skeleton'

// Loads it without the viewer's Google sign-in, so it looks as it does to a stranger. Chrome and Edge only.
const SIGNED_OUT = { credentialless: true }
// In a smaller box, Google's player is cut off at the edges. Its touch controls need more room, or the pause button is lost.
const SMALLEST = { width: 320, height: 300 }
const SMALLEST_TOUCH = { width: 770, height: 433 }

/** Google's own player, for a video, image or PDF kept in Drive. */
export function DrivePlayer({ url, label, asStranger }: { url: string; label: string; asStranger?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const [loaded, setLoaded] = useState(false)

  useLayoutEffect(() => {
    const element = box.current!
    const measure = () => {
      const { clientWidth, clientHeight } = element
      const least = matchMedia('(pointer: coarse)').matches ? SMALLEST_TOUCH : SMALLEST
      if (clientWidth && clientHeight) setScale(Math.min(1, clientWidth / least.width, clientHeight / least.height))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={box} className="relative size-full overflow-hidden bg-stage">
      {!loaded && <Skeleton className="absolute inset-0 rounded-none" />}
      <iframe
        {...(asStranger && SIGNED_OUT)}
        src={url}
        title={label}
        allow="autoplay; fullscreen"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        // Laid out at a size it can use, then shrunk to fill the box exactly.
        style={{ width: `${100 / scale}%`, height: `${100 / scale}%`, transform: scale < 1 ? `scale(${scale})` : undefined }}
        className="absolute top-0 left-0 max-w-none origin-top-left border-0"
      />
    </div>
  )
}

/** For when the player is too small, or asks to sign in. */
export function DriveLink({ url }: { url: string }) {
  return (
    <a href={url.replace('/preview', '/view')} target="_blank" rel="noopener noreferrer" className="-my-1 inline-flex h-11 items-center gap-1.5 justify-self-start font-medium text-muted underline underline-offset-4 transition-colors desktop:hover:text-ink">
      Open in Google Drive
      <IconExternalLink size={16} stroke={1.75} aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  )
}
