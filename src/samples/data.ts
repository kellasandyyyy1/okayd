// Made-up people, prices and files for /kitexample. Nothing here is real.
import type { ChangeRequest, ClientProject, Comment, Notification, Payment, PaymentMatch, Profile, Project, ProjectStatus, Version } from '../lib/types'
import clip from './clip.mp4'

const DAY = 24 * 60 * 60 * 1000
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString()
const dueIn = (days: number) => new Date(Date.now() + days * DAY).toLocaleDateString('en-CA')
const uuid = (kind: number, number: number) => `${String(kind).padStart(8, '0')}-0000-4000-8000-${String(number).padStart(12, '0')}`

export const USER = uuid(1, 1)
export const EMAIL = 'sample.studio.manila@example.com'

export const profile: Profile = {
  id: USER,
  display_name: 'Sample Studio',
  account_name: 'Sample Studio',
  gcash_number: '09170000000',
  maya_number: '09170000000',
  bank_name: 'Sample Bank',
  bank_account_number: '0000000000',
  qr_path: 'qr',
  muted: ['comment'],
}

/** Where a sample file would be. The path is what the data below calls it. */
export function sampleFile(path: string) {
  if (path === 'clip') return clip
  return `data:image/svg+xml,${encodeURIComponent(path === 'qr' ? qr() : path === 'receipt.png' ? receipt() : poster(path))}`
}

function poster(name: string) {
  const second = name.endsWith('2')
  const [back, front] = second ? ['#0f3d3e', '#f2c14e'] : ['#d9d4c7', '#1f2a37']
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000"><rect width="1600" height="1000" fill="${back}"/><circle cx="1180" cy="${second ? 420 : 560}" r="${second ? 330 : 240}" fill="${front}"/><g fill="${front}" font-family="sans-serif" font-weight="700"><text x="120" y="440" font-size="${second ? 170 : 120}">Harbor</text><text x="120" y="${second ? 610 : 570}" font-size="${second ? 170 : 120}">Coffee</text><text x="124" y="860" font-size="44" font-weight="400">Sample artwork, version ${second ? 2 : 1}</text></g></svg>`
}

function receipt() {
  const line = (y: number, name: string, value: string) => `<text x="60" y="${y}" fill="#667">${name}</text><text x="660" y="${y}" text-anchor="end">${value}</text>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1200" viewBox="0 0 720 1200"><path fill="#fff" d="M0 0h720v1200H0z"/><g font-family="sans-serif" font-size="30" fill="#1f2a37"><text x="360" y="200" text-anchor="middle" font-size="48" font-weight="700">Sample receipt</text><text x="360" y="260" text-anchor="middle" fill="#667">Not a real payment</text><path d="M60 330h600M60 800h600" stroke="#dde"/>${line(430, 'Sent to', 'Sample Studio')}${line(530, 'Reference', '0000 123 456')}${line(630, 'Paid with', 'GCash')}${line(730, 'Status', 'Sent')}</g></svg>`
}

/** Looks like a QR code, but holds nothing to scan. */
function qr() {
  let cells = ''
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) if ((x * 7 + y * 13 + x * y) % 5 < 2) cells += `<path d="M${x + 2} ${y + 2}h1v1h-1z"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 25"><path fill="#fff" d="M0 0h25v25H0z"/>${cells}</svg>`
}

let made = 0
const version = (number: number, days: number, extra: Partial<Version> = {}): Version => ({
  id: uuid(3, ++made),
  number,
  note: number > 1 ? 'Bigger title and warmer colors.' : 'First look. Tell me what you think of the colors.',
  preview_path: `poster-${number}`,
  preview_link: null,
  preview_type: 'image/png',
  final_path: 'final',
  final_name: 'final.png',
  created_at: ago(days),
  ...extra,
})
const comment = (author: Comment['author'], on: Version | null, body: string, extra: Partial<Comment> = {}): Comment => ({
  id: uuid(4, ++made),
  version_id: on?.id ?? null,
  author,
  body,
  time_ms: null,
  pin_x: null,
  pin_y: null,
  resolved_at: null,
  created_at: ago(0.5),
  ...extra,
})
const request = (state: ChangeRequest['state'], extra: Partial<ChangeRequest> = {}): ChangeRequest => ({ id: uuid(5, ++made), included: true, fee: null, state, created_at: ago(0.4), ...extra })
const payment = (amount: number, state: Payment['state'], extra: Partial<Payment> = {}): Payment => ({
  id: uuid(6, ++made),
  amount,
  method: 'gcash',
  reference: '0000 123 456',
  reference_key: '0000123456',
  receipt_path: 'receipt.png',
  receipt_hash: 'sample',
  state,
  reject_reason: null,
  submitted_at: ago(0.2),
  ...extra,
})

function project(number: number, status: ProjectStatus, title: string, client: string, amount: number, due: number, extra: Partial<Project> = {}, revisions = 2): Project {
  const addons = extra.addons ?? 0
  return {
    id: uuid(2, number),
    title,
    client_name: client,
    client_email: 'client@example.com',
    amount,
    status,
    approved_version_id: null,
    briefs: {
      goal: 'Bring more people to the opening weekend, mostly from Instagram and Facebook.',
      deliverables: 'One 1600 x 1000 image\nOne square crop for Instagram\nThe editable file',
      reference_links: 'https://example.com/moodboard',
      due_date: dueIn(due),
      revisions_included: revisions,
    },
    versions: [],
    comments: [],
    change_requests: [],
    payments: [],
    client_emails: [],
    ...extra,
    addons,
    total: amount + addons,
  }
}

const review = [version(2, 1, { final_path: null, final_name: null }), version(1, 3)]
const reel = [version(1, 1, { preview_path: 'clip', preview_type: 'video/mp4', note: 'Rough cut with temporary music.' })]
const changes = [version(1, 2)]
const extra = [version(2, 2), version(1, 5)]
const offered = [version(2, 2), version(1, 6)]
const locked = [version(2, 2), version(1, 6)]
const checking = [version(2, 3), version(1, 7)]
const refused = [version(1, 4)]
const done = [version(2, 9), version(1, 12)]

/** One project at every step. */
export const projects = {
  draft: project(1, 'draft', 'Bakery logo refresh', 'Client A', 4500, 14),
  briefSent: project(2, 'brief_sent', 'Food truck menu', 'Client B', 6200, 9, {
    comments: [comment('client', null, 'Can the menu also work as a printed A4 page?')],
  }),
  briefApproved: project(3, 'brief_approved', 'Podcast cover art', 'Client C', 3000, 5),
  review: project(4, 'in_review', 'Harbor Coffee opening poster', 'Client D', 8500, 2, {
    versions: review,
    comments: [
      comment('client', review[1], 'The first one felt a bit cold.', { created_at: ago(2) }),
      comment('client', review[0], 'Love this color.', { pin_x: 0.74, pin_y: 0.4, resolved_at: ago(0.1) }),
      comment('client', review[0], 'Can the title be a little bigger here?', { pin_x: 0.2, pin_y: 0.45 }),
      comment('editor', review[0], 'Yes, I’ll try it at the next size up.', { created_at: ago(0.3) }),
    ],
  }),
  video: project(5, 'in_review', 'Gym launch reel', 'Client E', 12000, 6, {
    versions: reel,
    comments: [comment('client', reel[0], 'Hold this shot for one more second.', { time_ms: 1500 })],
  }),
  changes: project(6, 'in_review', 'Wedding invitation set', 'Client F', 5400, 8, {
    versions: changes,
    change_requests: [request('accepted')],
    comments: [comment('client', changes[0], 'Please swap the two dates and use the green from the brief.')],
  }),
  needsFee: project(7, 'in_review', 'Travel vlog intro', 'Client G', 7800, 4, {
    versions: extra,
    change_requests: [request('needs_fee', { included: false }), request('done')],
    comments: [comment('client', extra[0], 'One more try with a faster opening, please.')],
  }, 1),
  feeOffered: project(8, 'in_review', 'Product launch banner', 'Client H', 9600, 3, {
    versions: offered,
    change_requests: [request('fee_offered', { included: false, fee: 1500 }), request('done')],
  }, 1),
  approved: project(9, 'approved', 'Restaurant signage', 'Client I', 15000, 0, { versions: locked, approved_version_id: locked[0].id, addons: 1500 }),
  refused: project(10, 'approved', 'Birthday montage', 'Client J', 5000, 0, {
    versions: refused,
    approved_version_id: refused[0].id,
    payments: [payment(5000, 'rejected', { reject_reason: 'I can’t find this amount in my account yet.' })],
  }),
  paymentSent: project(11, 'payment_sent', 'Event teaser', 'Client K', 18500, 0, { versions: checking, approved_version_id: checking[0].id, payments: [payment(18500, 'submitted')] }),
  paid: project(12, 'paid', 'Real estate walkthrough', 'Client L', 22000, 0, { versions: done, approved_version_id: done[0].id, payments: [payment(22000, 'confirmed', { submitted_at: ago(8) })] }),
}
export const all = Object.values(projects)

/** The payment to confirm uses a number that was seen before. */
export const matches: PaymentMatch[] = [{ id: projects.paid.payments[0].id, state: 'confirmed', reference_key: '0000123456', submitted_at: ago(8), projects: { title: projects.paid.title } }]

const notice = (number: number, kind: Notification['kind'], about: Project, days: number, read = true, times = 1): Notification => ({
  id: uuid(7, number),
  project_id: about.id,
  kind,
  times,
  read_at: read ? ago(0) : null,
  created_at: ago(days),
  projects: { title: about.title, client_name: about.client_name },
})
export const notifications = [
  notice(1, 'payment_sent', projects.paymentSent, 0.05, false),
  notice(2, 'extra_round_requested', projects.needsFee, 0.2, false),
  notice(3, 'comment', projects.review, 0.5, false, 3),
  notice(4, 'changes_requested', projects.changes, 1),
  notice(5, 'version_approved', projects.approved, 2),
  notice(6, 'fee_accepted', projects.approved, 3),
  notice(7, 'fee_declined', projects.refused, 4),
  notice(8, 'brief_approved', projects.briefApproved, 5),
]

/** The same project, as the private link shows it. */
export function asClient(source: Project): ClientProject {
  const change = source.change_requests[0]
  const last = source.payments[0]
  const approved = source.versions.find(({ id }) => id === source.approved_version_id)
  const { display_name, account_name, gcash_number, maya_number, bank_name, bank_account_number } = profile
  return {
    live: `client:sample-${source.id}`,
    title: source.title,
    client_name: source.client_name,
    editor_name: display_name,
    amount: source.amount,
    addons: source.addons,
    total: source.total,
    status: source.status as ClientProject['status'],
    rounds_left: source.briefs!.revisions_included - source.change_requests.filter(({ included }) => included).length,
    change_request: change ?? null,
    approved_version_id: source.approved_version_id,
    brief: source.briefs!,
    versions: source.versions.map((item) => ({ ...item, preview_url: item.preview_link ?? sampleFile(item.preview_path!) })),
    comments: source.comments,
    payment: last ?? null,
    pay_to: source.status === 'approved' ? { account_name, gcash_number, maya_number, bank_name, bank_account_number, qr_url: sampleFile('qr') } : null,
    final_ready: source.status === 'paid' && Boolean(approved?.final_path),
  }
}
