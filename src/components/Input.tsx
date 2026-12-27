import { IconAlertCircle, IconEye, IconEyeOff } from '@tabler/icons-react'
import { useEffect, useId, useState, type ComponentProps, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { cx } from '../lib/cx'

// Each kind opens the right on-screen keyboard and autofill.
const kinds = {
  text: { type: 'text' },
  email: { type: 'email', inputMode: 'email', autoComplete: 'email', autoCapitalize: 'none', spellCheck: false },
  phone: { type: 'tel', inputMode: 'tel', autoComplete: 'tel' },
  money: { type: 'text', inputMode: 'decimal', autoComplete: 'off' },
  number: { type: 'text', inputMode: 'numeric', autoComplete: 'off' },
  url: { type: 'url', inputMode: 'url', autoCapitalize: 'none', spellCheck: false },
  search: { type: 'search', inputMode: 'search', enterKeyHint: 'search' },
  // Once shown it's plain text, which phones would capitalize and spelling checkers may send away.
  password: { type: 'password', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false },
  code: { type: 'text', inputMode: 'numeric', autoComplete: 'one-time-code' },
  date: { type: 'date' },
} as const satisfies Record<string, ComponentProps<'input'>>

type FieldText = { label: string; hint?: string; error?: string }

// 16px text on touch layouts stops iOS zooming in on focus.
const control = 'field w-full px-4 text-base desktop:text-sm'

function Field({ id, label, hint, error, children }: FieldText & { id: string; children: ReactNode }) {
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      <p data-note id={`${id}-note`} className={cx('flex items-start gap-1 text-xs empty:hidden', error ? 'text-issue' : 'text-muted')}>
          {error && <IconAlertCircle size={16} stroke={1.75} aria-hidden="true" className="shrink-0" />}
          {error || hint}
        </p>
    </div>
  )
}

/** The eye inside a password field. The password hides again when its form is sent. */
function PasswordToggle({ id, shown, onChange, disabled }: { id: string; shown: boolean; onChange: (shown: boolean) => void; disabled?: boolean }) {
  useEffect(() => {
    const form = (document.getElementById(id) as HTMLInputElement | null)?.form
    const hide = () => onChange(false)
    form?.addEventListener('submit', hide)
    return () => form?.removeEventListener('submit', hide)
  }, [id, onChange])

  function toggle() {
    const input = document.getElementById(id) as HTMLInputElement
    const { selectionStart, selectionEnd } = input
    flushSync(() => onChange(!shown))
    // Changing the type can send the cursor to the start.
    if (document.activeElement === input) input.setSelectionRange(selectionStart, selectionEnd)
  }

  const Glyph = shown ? IconEyeOff : IconEye
  const label = shown ? 'Hide password' : 'Show password'
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-controls={id}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()} // keeps the field focused and the keyboard open
      onClick={toggle}
      className="absolute top-0.5 right-0.5 grid size-11 place-items-center rounded-xl text-muted transition-colors active:text-ink desktop:hover:text-ink"
    >
      <Glyph size={20} stroke={1.75} aria-hidden="true" />
    </button>
  )
}

type InputProps = Omit<ComponentProps<'input'>, 'type'> & FieldText & { kind?: keyof typeof kinds }

export function Input({ label, hint, error, kind = 'text', className, id: givenId, ...rest }: InputProps) {
  const autoId = useId()
  const id = givenId ?? autoId
  const money = kind === 'money'
  const password = kind === 'password'
  const [shown, setShown] = useState(false)
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        {money && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-4 z-1 flex items-center text-base text-muted desktop:text-sm">
            ₱
          </span>
        )}
        <input
          {...kinds[kind]}
          {...(password && shown && { type: 'text' })}
          {...rest}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${id}-note` : undefined}
          className={cx(control, 'h-12', money && 'pl-9 tabular-nums', password && 'pr-12', kind === 'code' && 'text-lg tracking-[0.2em] tabular-nums desktop:text-lg', kind === 'date' && 'appearance-none', className)}
        />
        {password && <PasswordToggle id={id} shown={shown} onChange={setShown} disabled={rest.disabled} />}
      </div>
    </Field>
  )
}

export function TextArea({ label, hint, error, className, id: givenId, ...rest }: ComponentProps<'textarea'> & FieldText) {
  const autoId = useId()
  const id = givenId ?? autoId
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <textarea
        rows={3}
        {...rest}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-note` : undefined}
        className={cx(control, 'block resize-y py-3', className)}
      />
    </Field>
  )
}
