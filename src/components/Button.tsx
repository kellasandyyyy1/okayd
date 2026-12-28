import { IconLoader2, type Icon } from '@tabler/icons-react'
import type { ComponentProps } from 'react'
import { cx } from '../lib/cx'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const variants: Record<Variant, string> = {
  primary: 'shadow-primary bg-ink text-on-ink desktop:hover:bg-ink-hover active:bg-ink-hover',
  secondary: 'shadow-button bg-surface text-ink desktop:hover:bg-canvas active:bg-fill',
  danger: 'shadow-primary bg-issue text-on-ink desktop:hover:bg-issue/90 active:bg-issue/90',
  ghost: 'text-ink desktop:hover:bg-fill active:bg-fill',
}

const base =
  'relative inline-flex h-11 shrink-0 items-center justify-center rounded-control font-medium select-none transition-[background-color,box-shadow,transform] active:scale-[0.98] disabled:pointer-events-none disabled:bg-fill disabled:text-muted disabled:shadow-none'

type ButtonProps = ComponentProps<'button'> & {
  /** Use one primary button per screen. */
  variant?: Variant
  icon?: Icon
  loading?: boolean
  /** Single key shown on desktop. The caller wires up the key itself. */
  shortcut?: string
}

export function Button({
  variant = 'secondary',
  icon: LeadIcon,
  loading = false,
  shortcut,
  className,
  children,
  onClick,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      aria-keyshortcuts={shortcut}
      onClick={(event) => {
        // aria-disabled keeps focus on the button while it works.
        if (loading) event.preventDefault()
        else onClick?.(event)
      }}
      className={cx(base, 'px-4 text-sm', variants[variant], className)}
    >
      <span className={cx('inline-flex items-center gap-2 whitespace-nowrap', loading && 'opacity-0')}>
        {LeadIcon && <LeadIcon size={18} stroke={1.75} aria-hidden="true" />}
        {children}
        {shortcut && (
          <kbd aria-hidden="true" className="hidden font-sans text-xs opacity-70 desktop:inline">
            {shortcut.toUpperCase()}
          </kbd>
        )}
      </span>
      {loading && <IconLoader2 size={18} aria-hidden="true" className="absolute animate-spin" />}
    </button>
  )
}

type IconButtonProps = Omit<ComponentProps<'button'>, 'children'> & { icon: Icon; label: string; loading?: boolean }

export function IconButton({ icon: Glyph, label, loading, className, type = 'button', disabled, ...rest }: IconButtonProps) {
  return (
    <button {...rest} type={type} disabled={disabled || loading} aria-busy={loading || undefined} aria-label={label} title={label} className={cx(base, variants.ghost, 'w-11', className)}>
      {loading ? <IconLoader2 size={20} aria-hidden="true" className="animate-spin" /> : <Glyph size={20} stroke={1.75} aria-hidden="true" />}
    </button>
  )
}
