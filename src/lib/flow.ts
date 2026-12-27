import type { Status } from '../components/Badge'
import type { ChangeRequest, ChangeState, ProjectStatus, ProjectSummary } from './types'

export const statusLabels: Record<ProjectStatus, { label: string; tone: Status }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  brief_sent: { label: 'Brief with client', tone: 'waiting' },
  brief_approved: { label: 'Brief approved', tone: 'neutral' },
  in_review: { label: 'In review', tone: 'waiting' },
  approved: { label: 'Waiting for payment', tone: 'waiting' },
  payment_sent: { label: 'Payment to confirm', tone: 'waiting' },
  paid: { label: 'Paid', tone: 'paid' },
}

const changeLabels: Partial<Record<ChangeState, { label: string; tone: Status }>> = {
  needs_fee: { label: 'Extra round requested', tone: 'waiting' },
  fee_offered: { label: 'Waiting on add-on fee', tone: 'waiting' },
  accepted: { label: 'Changes requested', tone: 'waiting' },
}

/** The request being worked out, if any. There is never more than one. */
export function openChange<T extends Pick<ChangeRequest, 'state'>>(requests: T[]) {
  return requests.find(({ state }) => changeLabels[state])
}

export function statusOf(project: Pick<ProjectSummary, 'status' | 'change_requests'>) {
  const open = project.status === 'in_review' ? openChange(project.change_requests) : undefined
  return (open && changeLabels[open.state]) ?? statusLabels[project.status]
}

/** What the editor has to do next, or null while it's the client's turn. */
export function nextAction(project: ProjectSummary): string | null {
  switch (project.status) {
    case 'draft':
      return 'Send the brief'
    case 'brief_approved':
      return 'Upload the first preview'
    case 'payment_sent':
      return 'Confirm the payment'
    case 'approved':
    case 'paid': {
      const approved = project.versions.find((version) => version.id === project.approved_version_id)
      return approved?.final_path ? null : 'Upload the final file'
    }
    default: {
      const change = openChange(project.change_requests)?.state
      if (change === 'needs_fee') return 'Set a fee for the extra round'
      if (change === 'accepted') return 'Upload the changes'
      const open = project.comments.filter((comment) => comment.author === 'client' && !comment.resolved_at).length
      return open === 0 ? null : open === 1 ? 'Answer 1 comment' : `Answer ${open} comments`
    }
  }
}

/** Approved work the client still owes for. */
export function isUnpaid(status: ProjectStatus) {
  return status === 'approved' || status === 'payment_sent'
}

/** A deadline matters until the client approves the work. */
export function hasDeadline(status: ProjectStatus) {
  return !isUnpaid(status) && status !== 'paid'
}
