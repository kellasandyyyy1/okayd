import type { MessageKind } from '../../supabase/functions/_shared/messages.ts'
import { extensionOf, typeOf } from './files'
import { send, type UploadOptions } from './upload'
import { key, supabase, url } from './supabase'
import type { Brief, Notification, NotificationKind, Payment, PaymentMatch, Profile, Project, ProjectSummary, Version } from './types'

type Result<T> = { data: T; error: unknown }

function unwrap<T>({ data, error }: Result<T>): NonNullable<T> {
  if (error) throw error
  return data as NonNullable<T>
}

// versions and projects point at each other, so name the relationship to follow.
const VERSIONS = 'versions!versions_project_id_fkey'

export async function listProjects() {
  return unwrap(
    await supabase
      .from('projects')
      .select(`id, title, client_name, client_email, amount, addons, total, status, approved_version_id, briefs(due_date), ${VERSIONS}(id, final_path), comments(author, resolved_at), change_requests(state)`)
      .order('updated_at', { ascending: false }),
  ) as unknown as ProjectSummary[]
}

export async function getProject(id: string) {
  const { data, error } = await supabase
    .from('projects')
    .select(`id, title, client_name, client_email, amount, addons, total, status, approved_version_id, briefs(*), ${VERSIONS}(*), comments(*), change_requests(*), payments(*), client_emails(id, kind, state, created_at)`)
    .eq('id', id)
    .order('number', { referencedTable: 'versions', ascending: false })
    .order('created_at', { referencedTable: 'comments' })
    .order('created_at', { referencedTable: 'change_requests', ascending: false })
    .order('submitted_at', { referencedTable: 'payments', ascending: false })
    .order('created_at', { referencedTable: 'client_emails', ascending: false })
    .maybeSingle()
  if (error) throw error
  return data as unknown as Project | null
}

export type ProjectInput = Brief & { title: string; client_name: string; client_email: string | null; amount: number }

export async function saveProject(id: string | null, input: ProjectInput): Promise<string> {
  return unwrap(
    await supabase.rpc('save_project', {
      p_id: id,
      p_title: input.title,
      p_client_name: input.client_name,
      p_client_email: input.client_email,
      p_amount: input.amount,
      p_goal: input.goal,
      p_deliverables: input.deliverables,
      p_reference_links: input.reference_links,
      p_due_date: input.due_date,
      p_revisions: input.revisions_included,
    }),
  )
}

export async function setStatus(id: string, status: 'brief_sent' | 'draft') {
  unwrap(await supabase.from('projects').update({ status }).eq('id', id))
}

export async function saveClientEmail(id: string, client_email: string) {
  unwrap(await supabase.from('projects').update({ client_email }).eq('id', id))
}

export async function emailClient(id: string, kind: MessageKind) {
  const { error } = await supabase.functions.invoke('send-email', { body: { project_id: id, kind } })
  if (error) throw await functionError(error)
}

export async function deleteProject(id: string) {
  const { error } = await supabase.functions.invoke('delete-project', { body: { project_id: id } })
  if (error) throw await functionError(error)
}

/** Edge Functions answer errors with { error: code }. */
export async function functionError(error: { context?: unknown }) {
  const details = error.context instanceof Response ? await error.context.json().catch(() => null) : null
  return typeof details?.error === 'string' ? { code: details.error } : error
}

// Client link -------------------------------------------------------------------

// The token goes after #, which browsers never send to a server or put in logs.
const toLink = (token: string) => `${location.origin}/c#${token}`

export async function getClientLink(id: string) {
  const { data, error } = await supabase.rpc('get_client_link', { p_project: id })
  if (error) throw error
  return data ? toLink(data) : null
}

export async function createClientLink(id: string) {
  return toLink(unwrap(await supabase.rpc('create_client_link', { p_project: id })))
}

export async function revokeClientLink(id: string) {
  unwrap(await supabase.rpc('revoke_client_link', { p_project: id }))
}

// Files -----------------------------------------------------------------------------

// Files that arrived but aren't attached to anything yet. Trying again after a
// failure skips them.
const arrived = new WeakMap<File, string>()

async function upload(bucket: string, folder: string, file: File, options?: UploadOptions) {
  const known = arrived.get(file)
  if (known) return known
  const path = `${folder}/${crypto.randomUUID()}.${extensionOf(file)}`
  const { data } = await supabase.auth.getSession()
  const { ok, data: answer } = await send(
    `${url}/storage/v1/object/${bucket}/${path}`,
    // Storage checks this type against the bucket's list.
    { apikey: key, authorization: `Bearer ${data.session?.access_token}`, 'content-type': typeOf(file), 'cache-control': 'max-age=3600' },
    file,
    options,
  )
  if (!ok) throw answer
  arrived.set(file, path)
  return path
}

/** One after the other, reported as a single upload. */
async function uploadAll(project: string, files: [bucket: string, file: File][], { signal, onProgress }: UploadOptions) {
  const total = files.reduce((sum, [, file]) => sum + file.size, 0)
  const paths: string[] = []
  let before = 0
  for (const [bucket, file] of files) {
    onProgress?.({ loaded: before, total })
    paths.push(await upload(bucket, project, file, { signal, onProgress: ({ loaded }) => onProgress?.({ loaded: before + Math.min(loaded, file.size), total }) }))
    before += file.size
  }
  onProgress?.({ loaded: total, total })
  return paths
}

export async function addVersion(project: string, preview: File | { link: string }, final: File | null, note: string, options: UploadOptions) {
  const linked = 'link' in preview
  const files: [bucket: string, file: File][] = []
  if (!linked) files.push(['previews', preview])
  if (final) files.push(['finals', final])
  const paths = files.length > 0 ? await uploadAll(project, files, options) : []
  const finalPath = final && paths.at(-1)
  const { error } = await supabase.from('versions').insert({
    project_id: project,
    note: note.trim() || null,
    // Left out for files, so uploads don't depend on the column being there yet.
    ...(linked ? { preview_link: preview.link } : { preview_path: paths[0] }),
    final_path: finalPath ?? null,
    final_name: final && final.name.slice(-200),
  })
  // 23505: these files are already a version. It was saved, but the answer got lost.
  if (error && error.code !== '23505' && error.message !== 'version_already_added') throw error
  if (!linked) arrived.delete(preview)
  if (final) arrived.delete(final)
}

export async function setFinal(project: string, version: Version, final: File, options: UploadOptions) {
  const [path] = await uploadAll(project, [['finals', final]], options)
  unwrap(await supabase.from('versions').update({ final_path: path, final_name: final.name.slice(-200) }).eq('id', version.id))
  arrived.delete(final)
}

const URL_SECONDS = 60 * 60
const signed = new Map<string, { url: Promise<string>; until: number }>()

/** Where a version's preview opens, for its editor. */
export async function versionUrl({ preview_link, preview_path }: Version) {
  return preview_link ?? fileUrl('previews', preview_path!)
}

/** Reuses a link while it's fresh, so reloading data doesn't restart a playing video. */
export function fileUrl(bucket: 'previews' | 'finals' | 'receipts' | 'payment-qr', path: string, download?: string) {
  const id = `${bucket}/${path}/${download ?? ''}`
  const known = signed.get(id)
  if (known && known.until > Date.now()) return known.url
  const link = supabase.storage
    .from(bucket)
    .createSignedUrl(path, URL_SECONDS, download ? { download } : undefined)
    .then((result) => unwrap(result).signedUrl)
  link.catch(() => signed.delete(id))
  signed.set(id, { url: link, until: Date.now() + (URL_SECONDS - 600) * 1000 })
  return link
}

// Comments and payments ----------------------------------------------------------

export async function addComment(project: string, version: string | null, body: string) {
  unwrap(await supabase.from('comments').insert({ project_id: project, version_id: version, body }))
}

export async function setResolved(comment: string, resolved: boolean) {
  unwrap(await supabase.from('comments').update({ resolved_at: resolved ? new Date().toISOString() : null }).eq('id', comment))
}

/** Offers a fee for the extra round, or 0 to do it for free. */
export async function setFee(request: string, fee: number) {
  unwrap(await supabase.from('change_requests').update({ fee, state: fee > 0 ? 'fee_offered' : 'accepted' }).eq('id', request))
}

export async function confirmPayment(payment: string) {
  unwrap(await supabase.from('payments').update({ state: 'confirmed' }).eq('id', payment))
}

export async function rejectPayment(payment: string, reason: string) {
  unwrap(await supabase.from('payments').update({ state: 'rejected', reject_reason: reason }).eq('id', payment))
}

/** Other payments to this editor with the same reference number or receipt. */
export async function listPaymentMatches(payment: Payment) {
  return unwrap(
    await supabase
      .from('payments')
      .select('id, state, reference_key, submitted_at, projects(title)')
      .neq('id', payment.id)
      .or(`reference_key.eq.${payment.reference_key},receipt_hash.eq.${payment.receipt_hash}`)
      .order('submitted_at', { ascending: false })
      .limit(5),
  ) as unknown as PaymentMatch[]
}

// Notifications ----------------------------------------------------------------------

export async function listNotifications() {
  const items = unwrap(
    await supabase
      .from('notifications')
      .select('id, project_id, kind, times, read_at, created_at, projects(title, client_name)')
      // Unread first, so the badge counts them all. Then back in order of time.
      .order('read_at', { ascending: false, nullsFirst: true })
      .order('created_at', { ascending: false })
      .limit(50),
  ) as unknown as Notification[]
  return items.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
}

export async function markNotificationsRead(project?: string) {
  const query = supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null)
  unwrap(await (project ? query.eq('project_id', project) : query))
}

export async function getMuted() {
  return (unwrap(await supabase.from('profiles').select('muted').single()) as { muted: NotificationKind[] }).muted
}

export async function getPushKey() {
  const { data, error } = await supabase.functions.invoke<{ key: string }>('push-key')
  if (error) throw await functionError(error)
  return data!.key
}

export async function addPushDevice(subscription: PushSubscription) {
  const { endpoint, keys } = subscription.toJSON()
  unwrap(await supabase.rpc('add_push_device', { p_endpoint: endpoint, p_p256dh: keys!.p256dh, p_auth: keys!.auth }))
}

export async function hasPushDevice(endpoint: string) {
  return unwrap(await supabase.from('push_devices').select('id').eq('endpoint', endpoint)).length > 0
}

export async function removePushDevice(endpoint: string) {
  unwrap(await supabase.from('push_devices').delete().eq('endpoint', endpoint))
}

/** After a password change: the other devices were signed out, so they stop hearing about clients too. */
export async function removeOtherPushDevices(endpoint = '') {
  unwrap(await supabase.from('push_devices').delete().neq('endpoint', endpoint))
}

// Profile ----------------------------------------------------------------------------

export async function getProfile() {
  return unwrap(await supabase.from('profiles').select('*').single()) as Profile
}

export async function saveProfile(id: string, changes: Partial<Omit<Profile, 'id'>>) {
  unwrap(await supabase.from('profiles').update(changes).eq('id', id))
}

export async function replaceQr(profile: Profile, file: File | null, options?: UploadOptions) {
  const path = file && (await upload('payment-qr', profile.id, file, options))
  await saveProfile(profile.id, { qr_path: path })
  if (file) arrived.delete(file)
  if (profile.qr_path) await supabase.storage.from('payment-qr').remove([profile.qr_path])
}
