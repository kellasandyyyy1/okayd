// Every screen of the app on sample data, at /kitexample. Only while developing.
import { IconChevronLeft, IconChevronRight, IconCopy, IconDeviceDesktop, IconDeviceMobile, IconDeviceTablet, IconRefresh } from '@tabler/icons-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button, IconButton } from '../components/Button'
import { TextArea } from '../components/Input'
import { Logo } from '../components/Logo'
import { useToast } from '../components/toast'
import { cx } from '../lib/cx'
import { useTheme } from '../lib/theme'
import { useLayout } from '../lib/viewport'
import { FRAME } from '../samples/frame'
import { groups, screens, type Screen, type Size } from '../samples/screens'
import { ThemeButton } from '../shell/ThemeButton'

const sizes = {
  phone: { label: 'Phone', icon: IconDeviceMobile, width: 390, height: 844 },
  tablet: { label: 'Tablet', icon: IconDeviceTablet, width: 820, height: 1180 },
  desktop: { label: 'Desktop', icon: IconDeviceDesktop, width: 1440, height: 900 },
}
const NOTES = 'okayd-kit-notes'

function readNotes(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(NOTES) ?? '{}')
  } catch {
    return {}
  }
}

export default function KitExample() {
  const toast = useToast()
  const layout = useLayout()
  const { theme } = useTheme()
  const [params, setParams] = useSearchParams()
  const [picked, setPicked] = useState<Size>('phone')
  const [again, setAgain] = useState(0)
  const [notes, setNotes] = useState(readNotes)

  const index = Math.max(0, screens.findIndex(({ id }) => id === params.get('screen')))
  const screen = screens[index]
  const size = screen.only ?? picked
  const noted = screens.filter(({ id }) => notes[id]?.trim())

  useEffect(() => {
    try {
      localStorage.setItem(NOTES, JSON.stringify(notes))
    } catch {
      // Storage is blocked: the notes last until reload.
    }
  }, [notes])

  const go = (id: string) => setParams({ screen: id }, { replace: true })
  const move = (by: number) => go(screens[(index + by + screens.length) % screens.length].id)

  async function copyNotes() {
    const text = groups
      .flatMap((group) => group.screens.filter(({ id }) => notes[id]?.trim()).map(({ id, title }) => `${group.title} > ${title} (${id}):\n${notes[id].trim()}`))
      .join('\n\n')
    try {
      await navigator.clipboard.writeText(text)
      toast({ message: 'Notes copied.' })
    } catch {
      toast({ status: 'issue', message: 'Copying didn’t work. Try again.' })
    }
  }

  return (
    <div className="visible-area grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] desktop:grid-cols-[264px_minmax(0,1fr)] desktop:grid-rows-1">
      {layout === 'desktop' ? (
        <nav aria-label="Screens" className="grid min-h-0 content-start gap-6 overflow-y-auto border-r p-4">
          <div className="flex h-11 items-center justify-between pl-3">
            <Logo />
            <ThemeButton />
          </div>
          {groups.map((group) => (
            <section key={group.title} className="grid gap-1">
              <h2 className="px-3 pb-1 text-xs font-medium text-muted">{group.title}</h2>
              {group.screens.map((item) => (
                <ScreenLink key={item.id} screen={item} current={item === screen} noted={Boolean(notes[item.id]?.trim())} onOpen={go} />
              ))}
            </section>
          ))}
        </nav>
      ) : (
        <header className="px-edge flex items-center gap-2 border-b bg-surface py-2 pt-[max(8px,env(safe-area-inset-top))]">
          <select
            aria-label="Screen"
            value={screen.id}
            onChange={(event) => go(event.target.value)}
            className="h-11 min-w-0 flex-1 rounded-control border border-control bg-surface px-3 text-base text-ink"
          >
            {groups.map((group) => (
              <optgroup key={group.title} label={group.title}>
                {group.screens.map(({ id, title }) => (
                  <option key={id} value={id}>
                    {title}
                    {notes[id]?.trim() ? ' (noted)' : ''}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <ThemeButton />
        </header>
      )}

      <main className="grid min-h-0 grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto]">
        <div className="px-edge flex min-h-14 items-center justify-between gap-3 border-b bg-surface">
          <h1 className="min-w-0 truncate text-base font-semibold">{screen.title}</h1>
          <div className="-mr-2 flex shrink-0 items-center gap-1">
            {layout !== 'phone' && (
              <div role="group" aria-label="Screen size" className="mr-2 flex gap-1">
                {(Object.keys(sizes) as Size[]).map((id) => {
                  const { label, icon: Glyph } = sizes[id]
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={size === id}
                      disabled={Boolean(screen.only) && screen.only !== id}
                      title={screen.only && screen.only !== id ? `Only on ${screen.only}` : undefined}
                      onClick={() => setPicked(id)}
                      className={cx(
                        'flex h-11 items-center gap-2 rounded-control px-3 font-medium transition-colors disabled:opacity-40',
                        size === id ? 'bg-fill text-ink' : 'text-muted desktop:hover:text-ink',
                      )}
                    >
                      <Glyph size={20} stroke={1.75} aria-hidden="true" />
                      {label}
                    </button>
                  )
                })}
              </div>
            )}
            <IconButton icon={IconRefresh} label="Start this screen over" onClick={() => setAgain(again + 1)} />
            <IconButton icon={IconChevronLeft} label="Previous screen" onClick={() => move(-1)} />
            <IconButton icon={IconChevronRight} label="Next screen" onClick={() => move(1)} />
          </div>
        </div>

        {/* The page reads its name once, so a new screen or theme needs a new frame. */}
        <Stage key={`${screen.id} ${theme} ${again}`} screen={screen} {...sizes[size]} />

        <div className="px-edge flex flex-wrap items-end gap-3 border-t bg-surface py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <div className="min-w-0 flex-[1_1_240px]">
            <TextArea
              label="Your notes on this screen"
              rows={layout === 'phone' ? 1 : 2}
              className="min-h-11"
              maxLength={2000}
              placeholder="What to add, change or remove"
              value={notes[screen.id] ?? ''}
              onChange={(event) => setNotes({ ...notes, [screen.id]: event.target.value })}
            />
          </div>
          <Button icon={IconCopy} disabled={noted.length === 0} onClick={copyNotes}>
            Copy all notes{noted.length > 0 && ` (${noted.length})`}
          </Button>
        </div>
      </main>
    </div>
  )
}

function ScreenLink({ screen, current, noted, onOpen }: { screen: Screen; current: boolean; noted: boolean; onOpen: (id: string) => void }) {
  return (
    <button
      type="button"
      aria-current={current ? 'page' : undefined}
      onClick={() => onOpen(screen.id)}
      className={cx(
        'flex min-h-11 items-center justify-between gap-2 rounded-control px-3 text-left font-medium transition-colors focus-visible:-outline-offset-2 desktop:hover:bg-fill',
        current ? 'bg-fill text-ink' : 'text-muted',
      )}
    >
      <span className="min-w-0 truncate">{screen.title}</span>
      {noted && (
        <span className="size-2 shrink-0 rounded-full bg-ink">
          <span className="sr-only">Has notes</span>
        </span>
      )}
    </button>
  )
}

/** The page at its real size, shrunk to fit. */
function Stage({ screen, label, width, height }: { screen: Screen; label: string; width: number; height: number }) {
  const box = useRef<HTMLDivElement>(null)
  const [space, setSpace] = useState({ width: 0, height: 0 })

  useLayoutEffect(() => {
    const element = box.current!
    const observer = new ResizeObserver(() => setSpace({ width: element.clientWidth, height: element.clientHeight }))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const scale = Math.max(0, Math.min(1, (space.width - 32) / width, (space.height - 32) / height))
  return (
    <div ref={box} className="grid min-h-0 min-w-0 place-items-center overflow-hidden bg-canvas">
      <div className="overflow-hidden rounded-card border bg-surface shadow-float" style={{ width: width * scale, height: height * scale }}>
        <iframe
          title={`${screen.title}, ${label}`}
          name={`${FRAME}${screen.id}`}
          src={screen.path}
         
          style={{ width, height, transform: `scale(${scale})` }}
          className="block origin-top-left border-0"
        />
      </div>
    </div>
  )
}
