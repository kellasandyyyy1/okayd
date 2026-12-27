import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Button } from '../../components/Button'
import { CodeInput, ResendButton } from '../../components/CodeInput'
import { Input } from '../../components/Input'
import { useToast } from '../../components/toast'
import { errorMessage } from '../../lib/errors'
import { VERSION } from '../../legal/details'
import { codeMessage } from '../../lib/password'
import { supabase } from '../../lib/supabase'
import { useFields } from '../../lib/useFields'
import { codeError, emailError, passwordError } from '../../lib/validate'
import { AuthLayout, FormError } from './AuthLayout'

const validate = ({ name, email, password }: { name: string; email: string; password: string }) => ({
  name: name.trim() ? undefined : 'Enter the name your clients know you by.',
  email: emailError(email),
  password: passwordError(password),
})
const validateCode = ({ code }: { code: string }) => ({ code: codeError(code) })

export default function SignUp() {
  // Set when sign-in finds an account that never entered its code.
  const pending = (useLocation().state as { email?: string } | null)?.email
  const toast = useToast()
  const [step, setStep] = useState<'details' | 'code'>(pending ? 'code' : 'details')
  const [values, setValues] = useState({ name: '', email: pending ?? '', password: '' })
  const { name, email, password } = values
  const details = useFields(values, setValues, validate)
  const [entered, setEntered] = useState({ code: '' })
  const code = useFields(entered, setEntered, validateCode)
  const [sentAt, setSentAt] = useState(Date.now)
  const [failed, setFailed] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function create() {
    if (busy) return
    setFailed(undefined)
    if (!details.check()) return
    setBusy(true)
    const { error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { display_name: name.trim(), agreed_to: VERSION } } })
    setBusy(false)
    if (error) return setFailed(errorMessage(error))
    setSentAt(Date.now())
    setStep('code')
  }

  async function verify() {
    if (busy || !code.check()) return
    setBusy(true)
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: entered.code, type: 'email' })
    if (error) {
      code.refuse({ code: codeMessage(error, sentAt) })
      setBusy(false)
    }
  }

  async function resend() {
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim() })
    toast(error ? { status: 'issue', message: errorMessage(error) } : { message: 'A new code is on its way.' })
    if (!error) setSentAt(Date.now())
  }

  if (step === 'code') {
    return (
      <AuthLayout
        form={code.form}
        title="Check your email"
        kay="wave"
        intro={
          <>
            We sent a code to <span className="font-medium break-all text-ink">{email}</span>. It works for one hour.
          </>
        }
        onSubmit={verify}
        footer={
          <p>
            No email? Check your spam folder. If you already have an account, <Link to="/signin">sign in</Link>
          </p>
        }
      >
        <CodeInput {...code.field('code')} />
        <Button variant="primary" type="submit" loading={busy}>
          Confirm email
        </Button>
        <ResendButton sentAt={sentAt} onResend={resend} />
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      form={details.form}
      title="Create your account"
      kay={failed ? 'error' : 'wave'}
      intro="For editors and designers. Your clients won’t need an account."
      onSubmit={create}
      footer={
        <p>
          Already have an account? <Link to="/signin">Sign in</Link>
        </p>
      }
    >
      <Input label="Your name or studio" autoComplete="name" maxLength={80} {...details.field('name')} />
      <Input kind="email" label="Email" autoComplete="username" {...details.field('email')} />
      <Input kind="password" label="Password" autoComplete="new-password" enterKeyHint="go" hint="At least 8 characters" {...details.field('password')} />
      <FormError>{failed}</FormError>
      <Button variant="primary" type="submit" loading={busy}>
        Create account
      </Button>
      <p className="text-xs text-pretty text-muted">By creating an account, you confirm that you’re 18 or older, agree to the Terms of Service and have read the Privacy Policy. Both are linked below.</p>
    </AuthLayout>
  )
}
