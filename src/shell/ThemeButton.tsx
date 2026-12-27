import { IconMoon, IconSun } from '@tabler/icons-react'
import { IconButton } from '../components/Button'
import { useTheme } from '../lib/theme'

export function ThemeButton() {
  const { theme, toggle } = useTheme()
  return (
    <IconButton icon={theme === 'dark' ? IconSun : IconMoon} label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'} onClick={toggle} />
  )
}
