import { IconCreditCard, IconEye, IconFileText, IconLockOpen, IconMessage, type Icon } from '@tabler/icons-react'

type Part = { label: string; icon: Icon; who: 'you' | 'client'; title: string; text: string }

/** One sample project from start to finish. The labels are the ones on a real project page. */
export const story: Part[] = [
  { label: 'Brief', icon: IconFileText, who: 'you', title: 'Agree on the work first', text: 'Write what you’ll make, the price and the deadline. Your client approves it before you start.' },
  { label: 'Preview', icon: IconEye, who: 'you', title: 'Show your work safely', text: 'Upload a preview and send one private link. Your client opens it without an account.' },
  { label: 'Comment', icon: IconMessage, who: 'client', title: 'Get feedback you can act on', text: 'They tap the exact spot to comment. Rounds of changes are counted, so extra ones can have a fee.' },
  { label: 'Pay', icon: IconCreditCard, who: 'client', title: 'Get approved, then paid', text: 'They approve a version and pay you directly by GCash, Maya or bank. okayd never holds the money.' },
  { label: 'Unlock', icon: IconLockOpen, who: 'you', title: 'Confirm to unlock the file', text: 'Check that the money arrived, then confirm. Only then can your client download the final file.' },
]
