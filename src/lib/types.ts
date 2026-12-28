import type { MessageKind } from '../../supabase/functions/_shared/messages.ts'

export type ProjectStatus = 'draft' | 'brief_sent' | 'brief_approved' | 'in_review' | 'approved' | 'payment_sent' | 'paid'
export type PaymentMethod = 'gcash' | 'maya' | 'bank'

export type Profile = {
  id: string
  display_name: string
  account_name: string | null
  gcash_number: string | null
  maya_number: string | null
  bank_name: string | null
  bank_account_number: string | null
  qr_path: string | null
  muted: NotificationKind[]
}

export type Brief = {
  goal: string
  deliverables: string
  reference_links: string | null
  due_date: string | null
  revisions_included: number
}

export type ChangeState = 'needs_fee' | 'fee_offered' | 'accepted' | 'declined' | 'done'

export type ChangeRequest = {
  id: string
  included: boolean
  fee: number | null
  state: ChangeState
  created_at: string
}

export type Version = {
  id: string
  number: number
  note: string | null
  /** An uploaded file, or else a Google Drive link. Always one of them. */
  preview_path: string | null
  preview_link: string | null
  preview_type: string
  final_path: string | null
  final_name: string | null
  created_at: string
}

export type Comment = {
  id: string
  version_id: string | null
  author: 'editor' | 'client'
  body: string
  time_ms: number | null
  pin_x: number | null
  pin_y: number | null
  resolved_at: string | null
  created_at: string
}

export type Payment = {
  id: string
  amount: number
  method: PaymentMethod
  reference: string
  /** Letters and digits only, so the same number matches however it's typed. */
  reference_key: string
  receipt_path: string
  receipt_hash: string
  state: 'submitted' | 'confirmed' | 'rejected'
  reject_reason: string | null
  submitted_at: string
}

/** An email the editor sent the client, or tried to. */
export type ClientEmail = { id: string; kind: MessageKind; state: 'sending' | 'sent' | 'failed'; created_at: string }

/** Another payment with the same reference number or receipt. */
export type PaymentMatch = Pick<Payment, 'id' | 'state' | 'reference_key' | 'submitted_at'> & { projects: { title: string } }

export type NotificationKind = 'brief_approved' | 'comment' | 'changes_requested' | 'extra_round_requested' | 'fee_accepted' | 'fee_declined' | 'version_approved' | 'payment_sent'

export type Notification = {
  id: string
  project_id: string
  kind: NotificationKind
  times: number
  read_at: string | null
  created_at: string
  projects: { title: string; client_name: string }
}

type ProjectBase = {
  id: string
  title: string
  client_name: string
  client_email: string | null
  amount: number
  /** Accepted fees for extra rounds. */
  addons: number
  total: number
  status: ProjectStatus
  approved_version_id: string | null
}

export type ProjectSummary = ProjectBase & {
  briefs: Pick<Brief, 'due_date'> | null
  versions: Pick<Version, 'id' | 'final_path'>[]
  comments: Pick<Comment, 'author' | 'resolved_at'>[]
  change_requests: Pick<ChangeRequest, 'state'>[]
}

export type Project = ProjectBase & {
  briefs: Brief | null
  versions: Version[]
  comments: Comment[]
  change_requests: ChangeRequest[]
  payments: Payment[]
  client_emails: ClientEmail[]
}

/** What the "client" Edge Function shows on the private link. */
export type ClientProject = {
  live: string
  title: string
  client_name: string
  editor_name: string
  amount: number
  addons: number
  total: number
  status: Exclude<ProjectStatus, 'draft'>
  rounds_left: number
  change_request: Pick<ChangeRequest, 'state' | 'fee' | 'included'> | null
  approved_version_id: string | null
  brief: Brief
  versions: ClientVersion[]
  comments: Comment[]
  payment: Pick<Payment, 'method' | 'reference' | 'state' | 'reject_reason' | 'submitted_at'> | null
  pay_to: (Pick<Profile, 'account_name' | 'gcash_number' | 'maya_number' | 'bank_name' | 'bank_account_number'> & { qr_url: string | null }) | null
  final_ready: boolean
}

export type ClientVersion = Pick<Version, 'id' | 'number' | 'note' | 'preview_type' | 'created_at'> & { preview_url: string | null }
