import { IconBellOff, IconDeviceMobile } from '@tabler/icons-react'
import { useRef, useState } from 'react'
import { Button } from '../components/Button'
import { Group, IconTile } from '../components/Group'
import { Switch } from '../components/Switch'
import { useToast } from '../components/toast'
import { getMuted, saveProfile } from '../lib/api'
import { errorMessage } from '../lib/errors'
import { noticeIcons } from '../lib/notifications'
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

const titles = { blocked: 'Blocked by your browser', install: 'Add okayd to your Home Screen', unsupported: 'Not available in this browser' }

export function NotificationSettings() {
  const user = useSession()?.user.id
  if (!user) return null // signing out
  return (
    <>
      <ThisDevice user={user} />
      <Types user={user} />
    </>
  )
}

function ThisDevice({ user }: { user: string }) {
  const toast = useToast()
  const { busy, run } = useTask()
  const { state, turnOn, turnOff } = usePush(user)
  const [wanted, setWanted] = useState(false)
  const allowed = state === 'on' || state === 'off'

  function change(on: boolean) {
    if (busy) return
    setWanted(on) // moves at once, and back if the browser says no
    void run(async () => {
      if (!on) await turnOff()
      else if (await turnOn()) toast({ message: 'Notifications are on for this device.' })
    })
  }

  return (
    <Group title="This device" note={allowed && <p role="status">{explain[state]}</p>}>
      {allowed ? (
        <Switch icon={IconDeviceMobile} label="Push notifications" checked={busy ? wanted : state === 'on'} onChange={change} />
      ) : (
        <div className="flex items-start gap-3 p-4">
          <IconTile icon={IconBellOff} />
          <div className="grid min-w-0 flex-1 gap-0.5" role="status">
            <p className="font-medium">{titles[state]}</p>
            <p className="text-pretty text-muted">{explain[state]}</p>
          </div>
        </div>
      )}
    </Group>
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
    <Group title="What to tell you about" note="What you turn off won’t show in your list or on your devices. Projects that need you stay on the Projects page.">
      {error ? (
        <div className="flex flex-wrap items-center gap-3 p-4">
          <p className="text-issue">{error}</p>
          <Button onClick={reload}>Try again</Button>
        </div>
      ) : (
        types.map(({ label, hint, kinds }) => (
          <Switch key={label} icon={noticeIcons[kinds[0]]} label={label} hint={hint} checked={muted && !kinds.every((kind) => muted.includes(kind))} onChange={(on) => change(kinds, on)} />
        ))
      )}
    </Group>
  )
}
