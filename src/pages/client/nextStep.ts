import type { Status } from '../../components/Badge'
import { formatPeso } from '../../lib/money'
import type { ClientProject } from '../../lib/types'

/** Where the project is, in the client's words, and whose turn it is. */
export function nextStep(project: ClientProject): { yours: boolean; tone: Status; title: string; detail: string } {
  const editor = project.editor_name || 'Your editor'
  const total = formatPeso(project.total)
  switch (project.status) {
    case 'brief_sent':
      return { yours: true, tone: 'neutral', title: 'Approve the brief', detail: `Read it through. Work starts once you approve, at ${total}. If something’s off, leave a comment instead.` }
    case 'brief_approved':
      return { yours: false, tone: 'waiting', title: 'The first preview is on its way', detail: `You approved the brief. ${editor} is working on it now.` }
    case 'in_review': {
      const change = project.change_request
      if (change?.state === 'accepted') {
        return { yours: false, tone: 'waiting', title: 'Your changes are being made', detail: `${editor} has your comments and will upload a new version here.` }
      }
      if (change?.state === 'needs_fee') {
        return { yours: false, tone: 'waiting', title: 'A fee is being set for your extra round', detail: `You’ve used every round in the price. ${editor} will suggest a fee, and you pay nothing extra unless you accept it. You can still approve the version as it is.` }
      }
      if (change?.state === 'fee_offered') {
        return {
          yours: true,
          tone: 'neutral',
          title: `Accept ${formatPeso(change.fee!)} for the extra round?`,
          detail: `Your total would go from ${total} to ${formatPeso(project.total + change.fee!)}. If you decline, you can still approve the version you have.`,
        }
      }
      return { yours: true, tone: 'neutral', title: `Review version ${project.versions[0].number}`, detail: 'Approve it if you’re happy, or comment on what to change and request changes.' }
    }
    case 'approved':
      return project.payment?.state === 'rejected'
        ? { yours: true, tone: 'issue', title: 'Payment not received yet', detail: `${editor} wrote: “${project.payment.reject_reason}” Check your payment, then send a receipt again.` }
        : { yours: true, tone: 'neutral', title: `Pay ${total}`, detail: `Version locked. Pay ${editor} directly, then send the receipt here to unlock your final file.` }
    case 'payment_sent':
      return { yours: false, tone: 'waiting', title: 'Your payment is being checked', detail: `${editor} will confirm that ${total} arrived. Your final file unlocks right after.` }
    case 'paid':
      return project.final_ready
        ? { yours: true, tone: 'paid', title: 'Your final file is ready', detail: 'Paid and unlocked. Save a copy somewhere safe.' }
        : { yours: false, tone: 'paid', title: 'Paid. The final file is coming', detail: `${editor} will add it here soon.` }
  }
}
