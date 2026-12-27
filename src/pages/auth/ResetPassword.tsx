import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Button } from '../../components/Button'
import { CodeInput, ResendButton } from '../../components/CodeInput'
import { Input } from '../../components/Input'
import { useToast } from '../../components/toast'
import { changePassword, checkPasswordCode, sendPasswordCode } from '../../lib/password'
import { useFields } from '../../lib/useFields'
import { codeError, emailError, passwordError } from '../../lib/validate'
import { AuthLayout, FormError } from './AuthLayout'

const validateEmail = ({ email }: { email: string }) => ({ email: emailError(email) })
const validateCode = ({ code }: { code: string }) => ({ code: codeError(code) })
const validatePassword = ({ password }: { password: string }) => ({ password: passwordError(password) })

export default function ResetPassword() {
  const navigate = useNavigate()
  const toast = useToast()
  const [step, setStep] = useState<'email' | 'code' | 'password' | 'done'>('email')
  const [address, setAddress] = useState({ email: (useLocation().state as { email?: string } | null)?.email ?? '' })
  const [entered, setEntered] = useState({ code: '' })
  const [chosen, setChosen] = useState({ password: '' })
  const who = useFields(address, setAddress, validateEmail)
  const code = useFields(entered, setEntered, validateCode)
  const next = useFields(chosen, setChosen, validatePassword)
  const [sentAt, setSentAt] = useState(0)
  const [failed, setFailed] = useState<string>()
  const [busy, setBusy] = useState(false)
  const email = address.email.trim()

  /** One at a time, so a double tap doesn't use the code twice. */
  async function run(task: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    await task()
    setBusy(false)
  }

  const send = () =>
    run(async () => {
      setFailed(undefined)
      if (!who.check()) return
      const problem = await sendPasswordCode(email)
      if (problem) return setFailed(problem)
      setSentAt(Date.now())
      setEntered({ code: '' })
      code.refuse({})
      setStep('code')
    })

  const enter = () =>
    run(async () => {
      if (!code.check()) return
      const problem = await checkPasswordCode(email, entered.code, sentAt)
      if (problem) return code.refuse({ code: problem })
      setStep('password')
    })

  const finish = () =>
    run(async () => {
      if (!next.check()) return
      const problem = await changePassword(chosen.password)
      if (problem) return next.refuse({ password: problem })
      setStep('done')
    })

  async function resend() {
    const problem = await sendPasswordCode(email)
    if (problem) return toast({ status: 'issue', message: problem })
    setSentAt(Date.now())
    toast({ message: 'If that email has an account, a new code is on its way.' })
  }

  if (step === 'email') {
    return (
      <AuthLayout
        form={who.form}
        title="Reset your password"
        intro="We’ll email you a code."
        kay={failed ? 'error' : 'idle'}
        onSubmit={send}
        footer={
          <p>
            Remembered it? <Link to="/signin">Sign in</Link>
          </p>
        }
      >
        <Input kind="email" label="Email" autoComplete="username" enterKeyHint="go" {...who.field('email')} />
        <FormError>{failed}</FormError>
        <Button variant="primary" type="submit" loading={busy}>
          Email me a code
        </Button>
      </AuthLayout>
    )
  }

  if (step === 'code') {
    return (
      <AuthLayout
        form={code.form}
        title="Enter your code"
        intro={
          <>
            If <span className="font-medium break-all text-ink">{email}</span> has an account, a code is on its way. It works for one hour.
          </>
        }
        onSubmit={enter}
        footer="No email after a few minutes? Check your spam folder, and that the address above is right."
      >
        <CodeInput {...code.field('code')} />
        <Button variant="primary" type="submit" loading={busy}>
          Continue
        </Button>
        <div className="flex flex-wrap gap-3 *:flex-1">
          <ResendButton sentAt={sentAt} onResend={resend} />
          <Button disabled={busy} onClick={() => setStep('email')}>
            Change email
          </Button>
        </div>
      </AuthLayout>
    )
  }

  if (step === 'password') {
    return (
      <AuthLayout form={next.form} title="Choose a new password" intro="Your other devices will need to sign in again." onSubmit={finish}>
        {/* So password managers save it under the right account. */}
        <input type="text" autoComplete="username" value={email} readOnly hidden />
        <Input key="new" kind="password" label="New password" autoComplete="new-password" enterKeyHint="go" hint="At least 8 characters" autoFocus {...next.field('password')} />
        <Button variant="primary" type="submit" loading={busy}>
          Change password
        </Button>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout form={next.form} title="Password changed" intro="You’re signed in here. Your other devices will need to sign in again." kay="celebrate" onSubmit={() => navigate('/', { replace: true })}>
      <Button key="done" variant="primary" type="submit" autoFocus>
        Go to your projects
      </Button>
    </AuthLayout>
  )
}
