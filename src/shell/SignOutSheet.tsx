import { ConfirmSheet } from '../components/ConfirmSheet'
import { signOut } from '../lib/session'
import { useTask } from '../lib/useTask'

/** Asked before every sign-out, wherever it starts. */
export function SignOutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { busy, run } = useTask()
  return (
    <ConfirmSheet danger open={open} onClose={() => !busy && onClose()} title="Sign out?" confirmLabel="Sign out" busy={busy} onConfirm={() => run(signOut)}>
      <p>You’ll need your email and password to get back in. Notifications on this device will stop.</p>
      <p>Your projects and client links keep working.</p>
    </ConfirmSheet>
  )
}
