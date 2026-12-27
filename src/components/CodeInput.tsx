import { useEffect, useState } from 'react'
import { CODE_LENGTH, RESEND_SECONDS } from '../lib/validate'
import { Button } from './Button'
import { Input } from './Input'

type CodeProps = { name: string; value: string; onChange: (event: { target: { value: string } }) => void; onBlur: () => void; error?: string }

/** Takes a pasted code with spaces or words around it. No maxLength: that would cut the paste before the digits. */
export function CodeInput({ onChange, ...field }: CodeProps) {
  return (
    <Input
      kind="code"
      label="Code from the email"
      hint={`${CODE_LENGTH} digits`}
      {...field}
      autoFocus
      onChange={(event) => onChange({ target: { value: event.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH) } })}
    />
  )
}

/** Waits between emails, like the server does. sentAt is when the last one went out. */
export function ResendButton({ sentAt, onResend }: { sentAt: number; onResend: () => Promise<unknown> }) {
  const [now, setNow] = useState(Date.now)
  const [busy, setBusy] = useState(false)
  const left = Math.min(RESEND_SECONDS, Math.ceil(sentAt / 1000 + RESEND_SECONDS - now / 1000))
  const waiting = left > 0
  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [waiting])
  return (
    <Button
      disabled={waiting}
      loading={busy}
      className="tabular-nums"
      onClick={async () => {
        setBusy(true)
        await onResend()
        setNow(Date.now())
        setBusy(false)
      }}
    >
      {waiting ? `Send again in ${left}s` : 'Send a new code'}
    </Button>
  )
}
