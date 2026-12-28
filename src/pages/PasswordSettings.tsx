import { IconLock } from '@tabler/icons-react'
import { useState } from 'react'
import { Button } from '../components/Button'
import { CodeInput, ResendButton } from '../components/CodeInput'
import { Row } from '../components/Group'
import { Input } from '../components/Input'
import { Kay } from '../components/Kay'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/toast'
import { changePassword, checkPasswordCode, sendPasswordCode } from '../lib/password'
import { useSession } from '../lib/session'
import { useFields } from '../lib/useFields'
import { useSecret } from '../lib/useSecret'
import { CODE_MINUTES, codeError, passwordError } from '../lib/validate'

const empty = { code: '', password: '' }

/** A row for a Group. Changing the password takes a code from the account's email, so an unlocked laptop isn't enough. */
export function PasswordSettings() {
  const email = useSession()?.user.email ?? ''
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<'send' | 'code' | 'done'>('send')
  // Kept while the sheet is closed, so opening it again doesn't need another email.
  const [sentAt, setSentAt] = useState(0)
  // A code works once. If only the password is refused, don't ask for the code again.
  const [verified, setVerified] = useState(false)
  const [values, setValues] = useState(empty)
  const { form, field, check, refuse } = useFields(values, setValues, ({ code, password }) => ({ code: verified ? undefined : codeError(code), password: passwordError(password) }))
  const { secret, stop, watch } = useSecret()
  const [busy, setBusy] = useState(false)

  function show() {
    if (step === 'code' && !verified && Date.now() - sentAt > CODE_MINUTES * 60_000) setStep('send')
    setOpen(true)
  }

  function close() {
    if (busy) return
    setOpen(false)
    setValues(empty)
    refuse({})
    stop()
    if (step !== 'done') return
    setVerified(false)
    setStep('send')
  }

  async function send() {
    const problem = await sendPasswordCode(email, { signedIn: true })
    if (problem) {
      toast({ status: 'issue', message: problem })
      return false
    }
    setSentAt(Date.now())
    return true
  }

  async function start() {
    if (busy) return
    setBusy(true)
    if (await send()) setStep('code')
    setBusy(false)
  }

  async function finish() {
    if (busy || !check()) return
    setBusy(true)
    let problem = verified ? undefined : await checkPasswordCode(email, values.code, sentAt)
    if (problem) refuse({ code: problem })
    else {
      setVerified(true)
      problem = await changePassword(values.password)
      if (problem) refuse({ password: problem })
      else setStep('done')
    }
    setBusy(false)
  }

  return (
    <>
      <Row icon={IconLock} label="Change password" onClick={show} />
      <Sheet open={open} onClose={close} title={step === 'done' ? 'Password changed' : 'Change password'}>
        <form
          ref={form}
          noValidate
          {...watch}
          onSubmit={(event) => {
            event.preventDefault()
            stop()
            if (step === 'send') void start()
            else if (step === 'code') void finish()
            else close()
          }}
          className="steady-notes grid gap-4"
        >
          <Kay state={secret ? 'private' : step === 'done' ? 'celebrate' : 'idle'} />
          {step === 'send' && (
            <>
              <p className="text-pretty text-muted">
                We’ll email a code to <span className="font-medium break-all text-ink">{email}</span> to check it’s you.
              </p>
              <Button key="send" variant="primary" type="submit" loading={busy}>
                Email me a code
              </Button>
            </>
          )}
          {step === 'code' && (
            <>
              <p className="text-pretty text-muted">
                {verified ? (
                  'Your code worked. Choose a new password.'
                ) : (
                  <>
                    We sent a code to <span className="font-medium break-all text-ink">{email}</span>. It works for one hour.
                  </>
                )}{' '}
                Your other devices will need to sign in again.
              </p>
              <input type="text" autoComplete="username" value={email} readOnly hidden />
              {!verified && <CodeInput {...field('code')} />}
              <Input kind="password" label="New password" autoComplete="new-password" enterKeyHint="go" hint="At least 8 characters" {...field('password')} />
              <Button key="change" variant="primary" type="submit" loading={busy}>
                Change password
              </Button>
              {!verified && <ResendButton sentAt={sentAt} onResend={async () => (await send()) && toast({ message: 'A new code is on its way.' })} />}
            </>
          )}
          {step === 'done' && (
            <>
              <p className="text-pretty text-muted">You’re still signed in here. Your other devices will need to sign in again.</p>
              <Button key="done" variant="primary" type="submit" autoFocus>
                Done
              </Button>
            </>
          )}
        </form>
      </Sheet>
    </>
  )
}
