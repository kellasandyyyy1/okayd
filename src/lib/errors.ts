// Codes from Supabase Auth, Storage, the database rules and Edge Functions.
const messages: Record<string, string> = {
  invalid_credentials: 'That email and password don’t match. Try again or reset your password.',
  otp_expired: 'That code is wrong or has expired. Check it or ask for a new one.',
  weak_password: 'Use at least 8 characters, and avoid common passwords.',
  same_password: 'That’s already your password. Choose a different one.',
  over_email_send_rate_limit: 'Too many emails were sent. Wait a few minutes, then ask again.',
  over_request_rate_limit: 'Too many tries. Wait a few minutes, then try again.',
  email_address_not_authorized: 'We can’t send email to that address yet.',
  email_address_invalid: 'That email address doesn’t look right. Check it and try again.',
  signup_disabled: 'New accounts are closed right now.',
  status_change_not_allowed: 'This project has moved on. Reload the page to see where it is.',
  only_drafts_can_be_edited: 'The brief is with your client. Take it back before editing.',
  versions_need_an_approved_brief: 'Your client needs to approve the brief first.',
  fee_not_settled: 'Settle the fee for the extra round before uploading a new version.',
  change_request_not_allowed: 'Your client already answered. Reload the page to see where it is.',
  // From the client's private link
  not_found: 'This link doesn’t work anymore. Ask your editor for a new one.',
  rate_limited: 'That’s a lot of tries. Wait a minute, then try again.',
  comments_are_closed: 'Comments are closed at this step.',
  newer_version_available: 'There’s a newer version. Take a look at it first.',
  changes_in_progress: 'Your editor is already working on your changes.',
  say_what_to_change: 'Add a comment or a note about what to change first.',
  fee_changed: 'The fee just changed. Check the new one before you answer.',
  payment_not_expected: 'This project isn’t waiting for a payment right now.',
  payment_sent_before: 'This reference number or receipt was already sent.',
  receipt_missing: 'Add a photo or screenshot of your receipt.',
  file_too_large: 'That file is too large. The limit is 5 MB.',
  file_type_not_allowed: 'Use a JPG, PNG, WebP or PDF file.',
  invalid_input: 'Something in there isn’t right. Check it and try again.',
  not_unlocked: 'The final file isn’t unlocked yet.',
  // Emailing a client
  email_not_set_up: 'Email isn’t set up for okayd yet. Copy the message instead.',
  email_failed: 'The email didn’t go through. Copy the message instead, or try again later.',
  email_limit: 'That’s enough emails for now. Copy the message instead, or try again later.',
  email_sending: 'That email is already on its way.',
  email_missing: 'Add your client’s email first.',
  message_outdated: 'This project has moved on. Reload the page to see where it is.',
  link_missing: 'This project has no working link. Copy the link once to make a new one.',
  payment_already_reviewed: 'This payment was already reviewed. Reload the page.',
  payment_waiting: 'Confirm the payment or mark it as not received before deleting this project.',
  // On /kitexample
  sample_only: 'This is a sample, so nothing was saved or sent.',
}

export function errorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const { code, message, name, status } = error as { code?: unknown; message?: unknown; name?: unknown; status?: unknown }
    if (typeof code === 'string' && messages[code]) return messages[code]
    if (typeof message === 'string') {
      if (messages[message]) return messages[message]
      // Supabase couldn't reach the mail server, or it refused. Its library calls that a FetchError too.
      if (/^Error sending/.test(message)) return `We couldn’t send the email. Try again in a few minutes.${import.meta.env.DEV ? ` Supabase said: ${message}. Only shown on this computer.` : ''}`
      if (/fetch|network/i.test(message) || (/FetchError$/.test(String(name)) && !status))
        return 'We can’t reach okayd. Check your connection and try again.'
      if (/exceeded the maximum allowed size/i.test(message)) return 'This file is too large.'
      if (/bucket not found/i.test(message)) return 'Okayd has nowhere to keep files yet, so nothing can be uploaded. Its storage still needs to be set up.'
      if (/row-level security/i.test(message)) return messages.status_change_not_allowed
      // Messages written for people, thrown by our own code.
      if (error instanceof Error && error.constructor === Error) return message
    }
  }
  console.error(error)
  // The real reason, never in the published app.
  if (import.meta.env.DEV && error && typeof error === 'object' && 'message' in error) return `Something went wrong: ${error.message}. Only shown on this computer.`
  return 'Something went wrong. Try again.'
}
