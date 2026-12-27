import { useState } from 'react'
import type { MessageKind } from '../../../supabase/functions/_shared/messages.ts'
import { useToast } from '../../components/toast'
import { emailClient, saveClientEmail } from '../../lib/api'
import type { Project } from '../../lib/types'
import { useTask } from '../../lib/useTask'
import { emailError } from '../../lib/validate'

/** Emails the client, only when the editor presses it. Copying always works, whatever happens here. */
export function useEmailClient(project: Project, kind: MessageKind | undefined, onChanged: () => Promise<void>) {
  const toast = useToast()
  const { busy, run } = useTask()
  const [to, setTo] = useState(project.client_email ?? '')
  const [checked, setChecked] = useState(false)

  async function send() {
    setChecked(true)
    if (!kind || busy || emailError(to)) return
    const address = to.trim()
    const sent = await run(async () => {
      try {
        if (address !== project.client_email) await saveClientEmail(project.id, address)
        await emailClient(project.id, kind)
      } finally {
        await onChanged() // a failed try is logged too
      }
    })
    if (sent) toast({ message: `Email sent to ${address}.` })
  }

  return { to, setTo, check: () => to && setChecked(true), error: checked ? emailError(to) : undefined, busy, send, last: kind && lastTry(project, kind) }
}

/** The latest finished try about this same thing, not about an older version or payment. */
function lastTry({ client_emails, versions, payments }: Project, kind: MessageKind) {
  const since = (kind === 'preview_ready' ? versions[0]?.created_at : kind === 'payment_not_received' ? payments[0]?.submitted_at : undefined) ?? ''
  return client_emails.find((email) => email.kind === kind && email.state !== 'sending' && email.created_at > since)
}
