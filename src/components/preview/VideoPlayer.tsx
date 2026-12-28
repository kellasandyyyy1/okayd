import { IconLoader2, IconMaximize, IconMinimize, IconPlayerPauseFilled, IconPlayerPlayFilled, IconVolume, IconVolumeOff, type Icon } from '@tabler/icons-react'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { cx } from '../../lib/cx'
import { formatTime } from '../../lib/dates'
import type { Comment } from '../../lib/types'

type Props = {
  player: RefObject<HTMLVideoElement | null>
  url: string
  label: string
  comments: Comment[]
  picked?: string
  onError: () => void
}

/** iPhones can only fill the screen with the video itself. */
type ApplePhone = HTMLVideoElement & { webkitEnterFullscreen?: () => void }

/** The preview with our own controls. Dots on the line are where comments were left. */
export function VideoPlayer({ player, url, label, comments, picked, onError }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLSpanElement>(null)
  const seek = useRef<HTMLInputElement>(null)
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  const [muted, setMuted] = useState(false)
  const [full, setFull] = useState(false)
  const [awake, setAwake] = useState(true)
  const [seconds, setSeconds] = useState(0)
  const [length, setLength] = useState(0)

  // Straight to the page on every frame: smoother than the four updates a second a video reports.
  function draw() {
    const video = player.current
    if (!video || !line.current || !seek.current) return
    line.current.style.transform = `scaleX(${length ? video.currentTime / length : 0})`
    seek.current.value = String(video.currentTime)
  }
  useEffect(() => {
    draw()
    if (!playing) return
    let next = requestAnimationFrame(function step() {
      draw()
      next = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(next)
  })

  useEffect(() => {
    const change = () => setFull(document.fullscreenElement === frame.current)
    document.addEventListener('fullscreenchange', change)
    return () => {
      document.removeEventListener('fullscreenchange', change)
      clearTimeout(rest.current)
    }
  }, [])

  function wake() {
    setAwake(true)
    clearTimeout(rest.current)
    rest.current = setTimeout(() => setAwake(false), 2500)
  }

  function toggle() {
    const video = player.current!
    wake()
    if (video.paused) video.play().catch(() => {}) // paused again before it started
    else video.pause()
  }

  function fill() {
    if (document.fullscreenElement) void document.exitFullscreen()
    else if ('requestFullscreen' in frame.current!) frame.current!.requestFullscreen().catch(() => {})
    else (player.current as ApplePhone).webkitEnterFullscreen?.()
  }

  const visible = awake || !playing
  return (
    <div
      ref={frame}
      onPointerMove={wake}
      onFocus={wake}
      className={cx('group/player relative size-full overflow-hidden bg-stage text-stage-ink', !visible && 'cursor-none')}
    >
      <video
        ref={player}
        src={url}
        aria-label={label}
        playsInline
        preload="metadata"
        onError={onError}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onWaiting={() => setLoading(true)}
        onPlaying={() => setLoading(false)}
        onSeeked={() => setLoading(false)}
        onTimeUpdate={(event) => setSeconds(event.currentTarget.currentTime)}
        // Some recordings don't say how long they are until they've played.
        onDurationChange={(event) => setLength(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
        onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
        onClick={() => (visible || !matchMedia('(hover: none)').matches ? toggle() : wake())}
        className="size-full object-contain"
      />

      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 bottom-12 grid place-items-center tablet:bottom-0">
        {loading ? (
          <IconLoader2 size={32} className="animate-spin" />
        ) : (
          <span className={cx('grid size-14 place-items-center rounded-full bg-stage-ink tablet:size-16 text-stage shadow-float transition-[opacity,scale] duration-300', playing ? 'scale-125 opacity-0' : 'scale-100')}>
            <IconPlayerPlayFilled size={26} className="translate-x-px" />
          </span>
        )}
      </span>

      <div
        className={cx(
          'absolute inset-x-0 bottom-0 bg-linear-to-t from-stage/90 to-transparent px-2 pt-8 pb-1 transition-[opacity,translate] duration-300 focus-within:translate-y-0 focus-within:opacity-100 tablet:px-3',
          visible ? '' : 'translate-y-2 opacity-0',
        )}
      >
        <div className="relative mx-2 -mb-2 flex h-11 items-center">
          <span aria-hidden="true" className="h-1 w-full overflow-hidden rounded-full bg-stage-ink/30 transition-[height] duration-200 group-has-[input:active]/player:h-2 desktop:group-has-[input:hover]/player:h-2">
            <span ref={line} className="block size-full origin-left bg-stage-ink" />
          </span>
          {length > 0 &&
            comments
              .filter((comment) => comment.time_ms !== null)
              .map((comment) => (
                <span
                  key={comment.id}
                  aria-hidden="true"
                  style={{ left: `${Math.min(100, (comment.time_ms! / 1000 / length) * 100)}%` }}
                  className={cx('pointer-events-none absolute -translate-x-1/2 rounded-full border-2 border-stage bg-stage-ink transition-[width,height] duration-300', comment.id === picked ? 'size-5' : 'size-3.5')}
                />
              ))}
          <input
            ref={seek}
            type="range"
            aria-label="Position in the video"
            aria-valuetext={`${formatTime(seconds * 1000)} of ${formatTime(length * 1000)}`}
            min={0}
            max={length || 1}
            step="any"
            defaultValue={0}
            disabled={!length}
            onChange={(event) => {
              player.current!.currentTime = Number(event.target.value)
              draw()
            }}
            onKeyDown={(event) => {
              const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key]
              if (!by) return
              event.preventDefault()
              player.current!.currentTime = Math.max(0, Math.min(length, player.current!.currentTime + by))
            }}
            // The line above is what's seen. Dragging here never swipes to another version.
            className="absolute inset-0 size-full cursor-pointer touch-none appearance-none rounded-control opacity-0"
          />
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-control group-has-[input:focus-visible]/player:outline-2 group-has-[input:focus-visible]/player:outline-stage-ink" />
        </div>
        <div className="flex items-center">
          <Control icon={playing ? IconPlayerPauseFilled : IconPlayerPlayFilled} label={playing ? 'Pause' : 'Play'} onClick={toggle} />
          <p className="mr-auto px-1 text-xs font-medium tabular-nums">
            {formatTime(seconds * 1000)}
            {length > 0 && <span className="text-stage-ink/80"> / {formatTime(length * 1000)}</span>}
          </p>
          <Control icon={muted ? IconVolumeOff : IconVolume} label={muted ? 'Turn sound on' : 'Turn sound off'} onClick={() => (player.current!.muted = !muted)} />
          <Control icon={full ? IconMinimize : IconMaximize} label={full ? 'Leave full screen video' : 'Full screen video'} onClick={fill} />
        </div>
      </div>
    </div>
  )
}

function Control({ icon: Glyph, label, onClick }: { icon: Icon; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-11 shrink-0 place-items-center rounded-full transition-[background-color,scale] focus-visible:-outline-offset-2 focus-visible:outline-stage-ink active:scale-90 desktop:hover:bg-stage-ink/15"
    >
      <Glyph size={20} stroke={1.75} aria-hidden="true" />
    </button>
  )
}
