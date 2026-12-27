export function emailError(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? undefined : 'Enter an email address like name@example.com.'
}

// Same minimum as supabase/config.toml.
export function passwordError(value: string) {
  return value.length >= 8 ? undefined : 'Use at least 8 characters.'
}

/** Accepts 18500, 18,500 and 18,500.50. */
export function parseMoney(value: string) {
  const plain = value.replace(/[,\s₱]/g, '')
  const amount = /^\d{1,9}(\.\d{1,2})?$/.test(plain) ? Number(plain) : 0
  return amount > 0 ? amount : null
}

// The same numbers as in supabase/config.toml and the project's dashboard:
// otp_length, otp_expiry and max_frequency. The emails say one hour too.
export const CODE_LENGTH = 8
export const CODE_MINUTES = 60
export const RESEND_SECONDS = 60

export function codeError(value: string) {
  return value.length === CODE_LENGTH ? undefined : `Enter all ${CODE_LENGTH} digits.`
}
