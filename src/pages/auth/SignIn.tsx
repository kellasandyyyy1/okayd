import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { errorMessage } from '../../lib/errors'
import { supabase } from '../../lib/supabase'
import { useFields } from '../../lib/useFields'
import { emailError } from '../../lib/validate'
import { AuthLayout, FormError } from './AuthLayout'

const validate = ({ email, password }: { email: string; password: string }) => ({ email: emailError(email), password: password ? undefined : 'Enter your password.' })

export default function SignIn() {
  const navigate = useNavigate()
  const [values, setValues] = useState({ email: '', password: '' })
  const { email, password } = values
  const { form, field, check } = useFields(values, setValues, validate)
  const [failed, setFailed] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (busy) return
    setFailed(undefined)
    if (!check()) return
    setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error?.code === 'email_not_confirmed') {
      await supabase.auth.resend({ type: 'signup', email: email.trim() })
      navigate('/signup', { state: { email: email.trim() } })
      return
    }
    // On success the session changes and the router moves on.
    if (error) {
      setFailed(errorMessage(error))
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      form={form}
      title="Sign in"
      kay={failed ? 'error' : 'wave'}
      onSubmit={submit}
      footer={
        <p>
          New here? <Link to="/signup">Create an account</Link>
        </p>
      }
    >
      <Input kind="email" label="Email" autoComplete="username" {...field('email')} />
      <div className="grid gap-1">
        <Input kind="password" label="Password" autoComplete="current-password" enterKeyHint="go" {...field('password')} />
        <Link to="/reset-password" state={{ email }} className="inline-flex h-11 items-center justify-self-start font-medium underline underline-offset-4">
          Forgot password?
        </Link>
      </div>
      <FormError>{failed}</FormError>
      <Button variant="primary" type="submit" loading={busy}>
        Sign in
      </Button>
    </AuthLayout>
  )
}
