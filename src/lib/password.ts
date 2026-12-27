import { errorMessage } from './errors'
import { forgetOnServer } from './push'
import { supabase } from './supabase'
import { CODE_MINUTES } from './validate'

/** These say nothing about whether the account exists. */
const SAFE = ['over_request_rate_limit', 'email_address_invalid', 'validation_failed']

/**
 * Emails a code for a new password. Resolves to a message when that failed.
 * Signed out, a failure that only happens to real accounts isn't told, so the
 * page answers the same for every email address.
 */
export async function sendPasswordCode(email: string, { signedIn = false } = {}) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim())
  if (!error) return undefined
  // Only while developing, never in the published app: the real reason, to set up email.
  if (import.meta.env.DEV) return `Supabase didn’t send it: ${error.message} (${error.code ?? error.status}). Only shown on this computer.`
  const offline = !error.status
  return signedIn || offline || SAFE.includes(error.code ?? '') ? errorMessage(error) : undefined
}

/**
 * Checks the code and signs in. The reset code is used in Settings too: Supabase
 * ignores a wrong reauthentication code when someone signed in within a day.
 */
export async function checkPasswordCode(email: string, code: string, sentAt: number) {
  const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: 'recovery' })
  return error ? codeMessage(error, sentAt) : undefined
}

/** Supabase answers the same for a wrong and an expired code. The clock tells them apart. */
export function codeMessage(error: { code?: string }, sentAt: number) {
  if (error.code !== 'otp_expired') return errorMessage(error)
  return Date.now() - sentAt > CODE_MINUTES * 60_000 ? 'That code has expired. Send a new one.' : 'That code isn’t right. Check the newest email, or send a new code.'
}

/** Needs the session from checkPasswordCode. Every other device has to sign in again. */
export async function changePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) return errorMessage(error)
  // Supabase already ends the other sessions with the change. This is a second lock on the same door.
  await supabase.auth.signOut({ scope: 'others' })
  await forgetOnServer('others')
  return undefined
}
