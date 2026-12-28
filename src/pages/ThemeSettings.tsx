import { IconCheck } from '@tabler/icons-react'
import { cx } from '../lib/cx'
import { useTheme } from '../lib/theme'

// Fixed colors: each picture shows its own theme, whichever is on.
const options = [
  { id: 'light', label: 'Light', page: '#f5f5f5', sheet: '#ffffff', line: '#e2e2e2', ink: '#141414' },
  { id: 'dark', label: 'Dark', page: '#0a0a0a', sheet: '#1b1b1b', line: '#363636', ink: '#f5f5f5' },
] as const

/** Takes effect at once, on this device only. */
export function ThemeSettings() {
  const { theme, setTheme } = useTheme()
  return (
    <fieldset className="grid max-w-[30rem] grid-cols-2 gap-4">
      <legend className="sr-only">Theme</legend>
      {options.map(({ id, label, page, sheet, line, ink }) => {
        const chosen = theme === id
        return (
          <label key={id} className="group relative grid cursor-pointer gap-3 rounded-[1.25rem] has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ink">
            <input type="radio" name="theme" checked={chosen} onChange={() => setTheme(id)} className="absolute inset-0 z-10 size-full cursor-pointer appearance-none opacity-0" />
            <span className={cx('block overflow-hidden rounded-[1.25rem] border transition-[box-shadow,scale] duration-200 group-active:scale-[0.98]', chosen ? 'ring-2 ring-ink' : 'desktop:group-hover:ring-2 desktop:group-hover:ring-line')}>
              <svg viewBox="0 0 160 112" aria-hidden="true" className="block w-full">
                <rect width="160" height="112" fill={page} />
                <rect x="16" y="16" width="52" height="8" rx="4" fill={ink} />
                <rect x="16" y="34" width="128" height="34" rx="9" fill={sheet} />
                <circle cx="33" cy="51" r="8" fill={line} />
                <rect x="49" y="44" width="58" height="5" rx="2.5" fill={ink} />
                <rect x="49" y="54" width="38" height="4" rx="2" fill={line} />
                <rect x="16" y="78" width="128" height="18" rx="9" fill={ink} />
                <rect x="62" y="85" width="36" height="4" rx="2" fill={page} />
              </svg>
            </span>
            <span className="flex items-center justify-center gap-2 font-medium">
              <span aria-hidden="true" className={cx('grid size-5 place-items-center rounded-full transition-colors', chosen ? 'bg-ink text-on-ink' : 'border border-control text-transparent')}>
                <IconCheck size={14} stroke={2.5} />
              </span>
              {label}
            </span>
          </label>
        )
      })}
    </fieldset>
  )
}
