import { messageText, type MessageKind } from '../../supabase/functions/_shared/messages.ts'
import { openChange } from './flow'
import type { Project } from './types'

const labels: Record<MessageKind, string> = {
  brief_ready: 'Brief ready',
  preview_ready: 'Preview ready',
  addon_fee: 'Add-on fee',
  payment_not_received: 'Payment not received',
  payment_confirmed: 'Payment confirmed',
}

type Now = Pick<Project, 'client_name' | 'title' | 'status' | 'versions' | 'change_requests' | 'payments' | 'approved_version_id'>

/** What just happened that the client should hear about. begin_client_email checks the same in the database. */
function kindFor({ status, change_requests, payments }: Now): MessageKind | undefined {
  const change = openChange(change_requests)?.state
  if (status === 'brief_sent') return 'brief_ready'
  if (status === 'in_review' && change === 'fee_offered') return 'addon_fee'
  if (status === 'in_review' && !change) return 'preview_ready'
  if (status === 'approved' && payments[0]?.state === 'rejected') return 'payment_not_received'
  if (status === 'paid') return 'payment_confirmed'
}

/** The link is added separately. No kind means a plain reminder, which isn't emailed. */
export function clientMessage(project: Now): { kind?: MessageKind; label: string; text: string } {
  const kind = kindFor(project)
  if (!kind) return { label: 'Project link', text: `Hi ${project.client_name}, here’s your private link to “${project.title}”. You can see where it stands and what’s next.` }
  const approved = project.versions.find((version) => version.id === project.approved_version_id)
  const facts = { client_name: project.client_name, title: project.title, version: project.versions[0]?.number ?? 1, final_ready: Boolean(approved?.final_path) }
  return { kind, label: labels[kind], text: messageText(kind, facts) }
}
