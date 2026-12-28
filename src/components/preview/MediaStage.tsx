import { IconFileTypePdf, IconMessage } from '@tabler/icons-react'
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { cx } from '../../lib/cx'
import type { Comment } from '../../lib/types'
import { Skeleton } from '../Skeleton'
import { DrivePlayer } from './DrivePlayer'
import { VideoPlayer } from './VideoPlayer'

export type Spot = { x: number; y: number }
/** nonce changes on every pick, so choosing the same comment again seeks again. */
export type Picked = { id: string; nonce: number }

type Props = {
  number: number
  type: string
  loadUrl: () => Promise<string>
  /** Only the version being shown plays, seeks and takes spots. */
  active: boolean
  comments: Comment[]
  picked?: Picked
  onPick?: (id: string) => void
  /** A spot being written about, not saved yet. */
  draft?: Spot
  /** Leave out to make the image read-only. */
  onPlace?: (spot: Spot) => void
  videoRef?: RefObject<HTMLVideoElement | null>
}

export function MediaStage({ number, type, loadUrl, active, comments, picked, onPick, draft, onPlace, videoRef }: Props) {
  const [url, setUrl] = useState<string>()
  const [failed, setFailed] = useState(false)
  const player = useRef<HTMLVideoElement>(null)
  const load = useRef(loadUrl)

  useEffect(() => {
    let current = true
    load.current().then(
      (next) => current && setUrl(next),
      () => current && setFailed(true),
    )
    return () => {
      current = false
    }
  }, [])

  useEffect(() => {
    if (!active) return player.current?.pause()
    if (videoRef) videoRef.current = player.current
    return () => {
      if (videoRef) videoRef.current = null
    }
  }, [active, url, videoRef])

  const time = active ? comments.find((comment) => comment.id === picked?.id)?.time_ms : undefined
  useEffect(() => {
    const element = player.current
    if (!element || time == null) return
    element.pause()
    element.currentTime = time / 1000
  }, [time, picked?.nonce, url])

  const label = `Preview of version ${number}`
  if (failed) return <p className="grid size-full place-items-center px-6 text-center text-muted">This preview didn’t load. Reload the page to try again.</p>
  if (!url) return <Skeleton className="size-full" />
  // Only while it's shown, since there's no way to pause it from here.
  if (type === 'link/drive') return active ? <DrivePlayer url={url} label={label} /> : <Skeleton className="size-full" />
  if (type.startsWith('image/')) {
    return <ImageStage url={url} label={label} comments={comments} picked={active ? picked : undefined} onPick={onPick} draft={active ? draft : undefined} onPlace={onPlace} onError={() => setFailed(true)} />
  }
  if (type.startsWith('video/')) {
    return <VideoPlayer player={player} url={url} label={label} comments={comments} picked={active ? picked?.id : undefined} onError={() => setFailed(true)} />
  }
  return (
    <div className="grid size-full place-content-center justify-items-center gap-3">
      <IconFileTypePdf size={32} stroke={1.5} aria-hidden="true" />
      <a href={url} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center font-medium underline underline-offset-4">
        Open PDF preview
      </a>
    </div>
  )
}

type ImageProps = Pick<Props, 'comments' | 'picked' | 'onPick' | 'draft' | 'onPlace'> & { url: string; label: string; onError: () => void }

function ImageStage({ url, label, comments, picked, onPick, draft, onPlace, onError }: ImageProps) {
  const box = useRef<HTMLDivElement>(null)
  const [space, setSpace] = useState({ width: 0, height: 0 })
  const [natural, setNatural] = useState({ width: 0, height: 0 })

  useLayoutEffect(() => {
    const element = box.current!
    const measure = () => setSpace({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // The frame hugs the picture, so a spot is a share of the picture and not of the empty bars.
  const scale = natural.width ? Math.min(space.width / natural.width, space.height / natural.height) : 0
  const pins = comments.filter((comment) => comment.pin_x !== null)

  return (
    <div ref={box} className="grid size-full place-items-center overflow-hidden">
      <div
        className={cx('relative', onPlace && 'cursor-crosshair')}
        style={{ width: natural.width * scale, height: natural.height * scale }}
        onClick={(event) => {
          if (!onPlace) return
          const frame = event.currentTarget.getBoundingClientRect()
          onPlace({ x: (event.clientX - frame.left) / frame.width, y: (event.clientY - frame.top) / frame.height })
        }}
      >
        <img
          src={url}
          alt={label}
          draggable={false}
          onLoad={(event) => setNatural({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
          onError={onError}
          className="size-full select-none"
        />
        {pins.map((comment) => (
          <button
            key={comment.id}
            type="button"
            aria-label={`Comment here: ${comment.body.slice(0, 80)}`}
            aria-pressed={comment.id === picked?.id}
            onClick={(event) => {
              event.stopPropagation()
              onPick?.(comment.id)
            }}
            style={place({ x: comment.pin_x!, y: comment.pin_y! })}
            className="group absolute grid size-11 -translate-1/2 cursor-pointer place-items-center rounded-full"
          >
            <Pin picked={comment.id === picked?.id} faded={comment.resolved_at !== null} />
          </button>
        ))}
        {draft && (
          <span style={place(draft)} className="pointer-events-none absolute grid size-11 -translate-1/2 place-items-center">
            <Pin picked />
          </span>
        )}
      </div>
    </div>
  )
}

/** Keeps the whole 44px target inside the picture, even for a spot in the corner. */
function place({ x, y }: Spot) {
  return { left: `clamp(22px, ${x * 100}%, 100% - 22px)`, top: `clamp(22px, ${y * 100}%, 100% - 22px)` }
}

function Pin({ picked, faded }: { picked?: boolean; faded?: boolean }) {
  return (
    <span
      className={cx(
        'grid place-items-center rounded-full border-2 border-on-ink bg-ink text-on-ink shadow-float transition-[width,height,opacity] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]',
        picked ? 'size-9' : 'size-7',
        faded && !picked && 'opacity-60',
      )}
    >
      <IconMessage size={picked ? 18 : 14} stroke={2} aria-hidden="true" />
    </span>
  )
}
