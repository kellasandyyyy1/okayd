import { useRef } from 'react'
import { Button } from '../components/Button'
import { Switch } from '../components/Switch'
import { useToast } from '../components/toast'
import { getMuted, saveProfile } from '../lib/api'
import { errorMessage } from '../lib/errors'
import { usePush, type PushState } from '../lib/push'
import { useSession } from '../lib/session'
import type { NotificationKind } from '../lib/types'
import { peek, useQuery } from '../lib/useQuery'
import { useTask } from '../lib/useTask'

const types: { label: string; hint?: string; kinds: NotificationKind[] }[] = [
  { label: 'Receipt uploaded', kinds: ['payment_sent'] },
  { label: 'Changes requested', kinds: ['changes_requested', 'extra_round_requested'] },
  { label: 'Version approved', kinds: ['version_approved'] },
  { label: 'Brief approved', kinds: ['brief_approved'] },
  { label: 'Add-on fee answered', kinds: ['fee_accepted', 'fee_declined'] },
  { label: 'Comments', hint: 'Grouped by project.', kinds: ['comment'] },
]

const explain: Record<PushState, string> = {
  on: 'On for this device. You’ll hear about comments, approvals, changes and receipts even when okayd is closed.',
  off: 'Hear about comments, approvals, changes and receipts on this device, even when okayd is closed.',
  blocked: 'Your browser is blocking notifications from okayd. Open the site settings next to the address, allow notifications, then come back here.',
  install: 'On iPhone and iPad, add okayd to your Home Screen first. Tap Share, then Add to Home Screen, and open okayd from there.',
  unsupported: 'This browser can’t show notifications. Try a current version of Chrome, Edge, Firefox or Safari.',
}

export function NotificationSettings() {
  const user = useSession()?.user.id
  if (!user) return null // signing out
  return (
    <div className="grid gap-6">
      <ThisDevice user={user} />
      <Types user={user} />
    </div>
  )
}

function ThisDevice({ user }: { user: string }) {
  const toast = useToast()
  const { busy, run } = useTask()
  const { state, turnOn, turnOff } = usePush(user)
  return (
    <section className="grid gap-3">
      <h3 className="font-semibold">This device</h3>
      <p className="max-w-[60ch] text-pretty text-muted" role="status">
        {explain[state]}
      </p>
      {state === 'off' && (
        <Button loading={busy} onClick={() => run(async () => (await turnOn()) && toast({ message: 'Notifications are on for this device.' }))} className="justify-self-start">
          Turn on notifications
        </Button>
      )}
      {state === 'on' && (
        <Button loading={busy} onClick={() => run(turnOff)} className="justify-self-start">
          Turn off on this device
        </Button>
      )}
    </section>
  )
}

function Types({ user }: { user: string }) {
  const toast = useToast()
  const key = `muted:${user}`
  const { data: muted, error, reload, mutate } = useQuery(key, getMuted)
  const saving = useRef(Promise.resolve())
  const saved = useRef<NotificationKind[]>(undefined)

  function change(kinds: NotificationKind[], on: boolean) {
    saved.current ??= muted
    mutate((old) => [...old.filter((kind) => !kinds.includes(kind)), ...(on ? [] : kinds)])
    const next = peek<NotificationKind[]>(key)!
    // One after another, so the last tap wins.
    saving.current = saving.current.then(async () => {
      try {
        await saveProfile(user, { muted: next })
        saved.current = next
      } catch (failure) {
        mutate(() => saved.current!) // works without a connection too
        toast({ status: 'issue', message: errorMessage(failure) })
      }
    })
  }

  return (
    <section className="grid gap-1 border-t pt-6">
      <h3 className="font-semibold">What to tell you about</h3>
      <p className="max-w-[60ch] text-pretty text-muted">What you turn off won’t show in your list or on your devices. Projects that need you stay on the Projects page.</p>
      {error ? (
        <div className="flex flex-wrap items-center gap-3 py-2">
          <p className="text-issue">{error}</p>
          <Button onClick={reload}>Try again</Button>
        </div>
      ) : (
        <div className="divide-y">
          {types.map(({ label, hint, kinds }) => (
            <Switch key={label} label={label} hint={hint} checked={muted && !kinds.every((kind) => muted.includes(kind))} onChange={(on) => change(kinds, on)} />
          ))}
        </div>
      )}
    </section>
  )
}
