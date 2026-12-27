import { IconMoon, IconSun } from '@tabler/icons-react'
import { useTheme } from '../lib/theme'

const options = [
  { id: 'light', label: 'Light', icon: IconSun },
  { id: 'dark', label: 'Dark', icon: IconMoon },
] as const

/** Takes effect at once, on this device only. */
export function ThemeSettings() {
  const { theme, setTheme } = useTheme()
  return (
    <fieldset className="grid max-w-[400px] grid-cols-2 gap-1 rounded-card bg-fill p-1">
      <legend className="sr-only">Theme</legend>
      {options.map(({ id, label, icon: Glyph }) => (
        <label
          key={id}
          className="relative flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl font-medium text-muted transition-[color,background-color,box-shadow] has-checked:bg-tab has-checked:shadow-tab has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink desktop:hover:text-ink"
        >
          <input type="radio" name="theme" checked={theme === id} onChange={() => setTheme(id)} className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0" />
          <Glyph size={20} stroke={1.75} aria-hidden="true" />
          {label}
        </label>
      ))}
    </fieldset>
  )
}
