import { IconCreditCard, IconEye, IconFileText, IconLockOpen, IconMessage, IconShieldCheck, IconThumbUp } from '@tabler/icons-react'
import type { Step } from '../components/Stepper'
import type { ProjectStatus } from './types'

export const steps: Step[] = [
  { label: 'Brief', icon: IconFileText },
  { label: 'Preview', icon: IconEye },
  { label: 'Comment', icon: IconMessage },
  { label: 'Approve', icon: IconThumbUp },
  { label: 'Pay', icon: IconCreditCard },
  { label: 'Confirm', icon: IconShieldCheck },
  { label: 'Unlock', icon: IconLockOpen },
]

export const currentStep: Record<ProjectStatus, number> = {
  draft: 0,
  brief_sent: 0,
  brief_approved: 1,
  in_review: 2,
  approved: 4,
  payment_sent: 5,
  paid: 7,
}
