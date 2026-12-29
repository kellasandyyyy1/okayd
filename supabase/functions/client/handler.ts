import type { SupabaseClient } from '@supabase/supabase-js'
import { pushLatest, type Push } from './push.ts'

const PREVIEW_URL_SECONDS = 60 * 60 // long enough to watch and comment
const FINAL_URL_SECONDS = 60
const RECEIPT_URL_SECONDS = 10 * 60
const MAX_RECEIPT_BYTES = 5 * 1024 * 1024
const MAX_JSON_BYTES = 16 * 1024

const ACTIONS = [
  'view',
  'comment',
  'approve_brief',
  'request_changes',
  'answer_fee',
  'approve_version',
  'submit_payment',
  'download',
  'receipt',
]
// What an editor gets a push notification for.
const PUSHED = ['comment', 'approve_brief', 'request_changes', 'answer_fee', 'approve_version', 'submit_payment']
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

class ClientError extends Error {
  status: number
  constructor(status: number, code: string) {
    super(code)
    this.status = status
  }
}

// Raised by the database when the request makes sense but the timing doesn't.
const CONFLICTS = [
  'status_change_not_allowed',
  'comments_are_closed',
  'newer_version_available',
  'payment_not_expected',
  'changes_in_progress',
  'say_what_to_change',
  'fee_changed',
  'payment_sent_before',
]

/**
 * POST { token, action, ... } as JSON. submit_payment is multipart form data,
 * because it carries the receipt. Errors come back as { error: code }.
 */
export async function handle(req: Request, admin: SupabaseClient, push: Push): Promise<Response> {
  try {
    if (req.method !== 'POST') throw new ClientError(405, 'method_not_allowed')
    const body = await readBody(req)
    const action = text(body.action, 30)
    const token = text(body.token, 64)
    if (!ACTIONS.includes(action)) throw new ClientError(400, 'unknown_action')
    if (!/^[0-9a-f]{64}$/.test(token)) throw new ClientError(404, 'not_found')

    const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
    const access = await rpc(admin, 'client_authorize', {
      p_token_hash: await sha256(token),
      p_action: action === 'receipt' ? 'view' : action, // reading, so it counts as a view
      p_ip_hash: await sha256(ip),
    })
    if (access.error === 'rate_limited') throw new ClientError(429, 'rate_limited')
    if (!access.project_id) throw new ClientError(404, 'not_found')

    const result = await run(admin, access.project_id, action, body)
    if (PUSHED.includes(action)) push.background(pushLatest(admin, access.project_id, push))
    return reply(200, result)
  } catch (error) {
    if (error instanceof ClientError) return reply(error.status, { error: error.message })
    // Details go to the function logs only.
    console.error(error)
    return reply(500, { error: 'server_error' })
  }
}

type Body = Record<string, unknown>

async function run(admin: SupabaseClient, project: string, action: string, body: Body): Promise<unknown> {
  switch (action) {
    case 'view':
      return view(admin, project)
    case 'comment':
      return {
        id: await rpc(admin, 'client_comment', {
          p_project: project,
          p_version: body.version_id == null ? null : uuid(body.version_id),
          p_body: text(body.body, 2000),
          p_time_ms: number(body.time_ms, 0, 2 ** 31 - 1, true),
          p_pin_x: number(body.pin_x, 0, 1),
          p_pin_y: number(body.pin_y, 0, 1),
        }),
      }
    case 'approve_brief':
      await rpc(admin, 'client_approve_brief', { p_project: project })
      return { ok: true }
    case 'approve_version':
      await rpc(admin, 'client_approve_version', { p_project: project, p_version: uuid(body.version_id) })
      return { ok: true }
    case 'request_changes':
      await rpc(admin, 'client_request_changes', {
        p_project: project,
        p_version: uuid(body.version_id),
        p_note: body.note == null ? null : text(body.note, 2000),
      })
      return { ok: true }
    case 'answer_fee':
      if (typeof body.accept !== 'boolean') throw new ClientError(400, 'invalid_input')
      await rpc(admin, 'client_answer_fee', {
        p_project: project,
        p_accept: body.accept,
        p_fee: number(body.fee, 0, 9999999),
      })
      return { ok: true }
    case 'submit_payment':
      return submitPayment(admin, project, body)
    case 'receipt':
      return viewReceipt(admin, project)
    default:
      return download(admin, project)
  }
}

type Version = { preview_path?: string | null; preview_link?: string | null; preview_url?: string | null }

async function view(admin: SupabaseClient, project: string) {
  const data = await rpc(admin, 'client_view', { p_project: project })
  const versions: Version[] = data.versions
  const paths = versions.flatMap((version) => version.preview_path ?? [])
  const urls = new Map<string | null, string>()
  if (paths.length > 0) {
    const { data: signed, error } = await admin.storage.from('previews').createSignedUrls(paths, PREVIEW_URL_SECONDS)
    if (error) throw error
    for (const item of signed) urls.set(item.path, item.signedUrl)
  }
  for (const version of versions) {
    version.preview_url = version.preview_link ?? urls.get(version.preview_path!) ?? null
    delete version.preview_path
    delete version.preview_link
  }
  if (data.pay_to) {
    const { qr_path, ...payTo } = data.pay_to
    data.pay_to = { ...payTo, qr_url: null }
    if (qr_path) {
      const { data: qr, error } = await admin.storage.from('payment-qr').createSignedUrl(qr_path, PREVIEW_URL_SECONDS)
      if (error) throw error
      data.pay_to.qr_url = qr.signedUrl
    }
  }
  return data
}

async function submitPayment(admin: SupabaseClient, project: string, body: Body) {
  const method = text(body.method, 10)
  if (!['gcash', 'maya', 'bank'].includes(method)) throw new ClientError(400, 'invalid_input')
  const reference = text(body.reference, 64)
  if (reference.replace(/[^A-Za-z0-9]/g, '').length < 4) throw new ClientError(400, 'invalid_input')
  const receipt = body.receipt
  if (!(receipt instanceof Blob) || receipt.size === 0) throw new ClientError(400, 'receipt_missing')
  if (receipt.size > MAX_RECEIPT_BYTES) throw new ClientError(413, 'file_too_large')

  const bytes = new Uint8Array(await receipt.arrayBuffer())
  const type = sniff(bytes)
  if (!type) throw new ClientError(415, 'file_type_not_allowed')

  const path = `${project}/${crypto.randomUUID()}.${type.extension}`
  const bucket = admin.storage.from('receipts')
  const { error } = await bucket.upload(path, bytes, { contentType: type.mime })
  if (error) throw error
  try {
    await rpc(admin, 'client_submit_payment', {
      p_project: project,
      p_method: method,
      p_reference: reference,
      p_receipt_path: path,
      p_receipt_hash: await sha256(bytes),
      p_send_anyway: body.send_anyway === 'true',
    })
  } catch (failure) {
    await bucket.remove([path])
    throw failure
  }
  return { ok: true }
}

async function download(admin: SupabaseClient, project: string) {
  // The database returns a file only when the project is paid.
  const [file] = await rpc(admin, 'client_final_file', { p_project: project })
  if (!file) throw new ClientError(403, 'not_unlocked')
  const { data, error } = await admin.storage
    .from('finals')
    .createSignedUrl(file.path, FINAL_URL_SECONDS, { download: file.name })
  if (error) throw error
  return { url: data.signedUrl, expires_in: FINAL_URL_SECONDS }
}

/** Only the receipt behind a confirmed payment, for the client who sent it. */
async function viewReceipt(admin: SupabaseClient, project: string) {
  const { data: payment, error } = await admin.from('payments').select('receipt_path').eq('project_id', project).eq('state', 'confirmed').limit(1).maybeSingle()
  if (error) throw error
  if (!payment) throw new ClientError(404, 'not_found')
  const { data, error: failure } = await admin.storage.from('receipts').createSignedUrl(payment.receipt_path, RECEIPT_URL_SECONDS)
  if (failure) throw failure
  return { url: data.signedUrl, pdf: payment.receipt_path.endsWith('.pdf') }
}

/** Goes by the file's first bytes. Its name and declared type can say anything. */
function sniff(bytes: Uint8Array) {
  const starts = (signature: number[], at = 0) => signature.every((byte, index) => bytes[at + index] === byte)
  if (starts([0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', extension: 'jpg' }
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: 'image/png', extension: 'png' }
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return { mime: 'image/webp', extension: 'webp' }
  if (starts([0x25, 0x50, 0x44, 0x46, 0x2d])) return { mime: 'application/pdf', extension: 'pdf' }
  return null
}

async function readBody(req: Request): Promise<Body> {
  const form = req.headers.get('content-type')?.startsWith('multipart/form-data') ?? false
  const bytes = await readLimited(req, form ? MAX_RECEIPT_BYTES + MAX_JSON_BYTES : MAX_JSON_BYTES)
  try {
    if (form) {
      const data = await new Response(bytes, { headers: { 'content-type': req.headers.get('content-type')! } }).formData()
      return Object.fromEntries(data)
    }
    const json = JSON.parse(new TextDecoder().decode(bytes))
    if (json && typeof json === 'object') return json
  } catch {
    // Reported below.
  }
  throw new ClientError(400, 'invalid_input')
}

/** Stops reading at the limit instead of trusting the Content-Length header. */
async function readLimited(req: Request, limit: number) {
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let size = 0
  for await (const chunk of req.body ?? []) {
    size += chunk.byteLength
    if (size > limit) throw new ClientError(413, 'file_too_large')
    chunks.push(chunk as Uint8Array<ArrayBuffer>)
  }
  return new Blob(chunks).arrayBuffer()
}

// deno-lint-ignore no-explicit-any
async function rpc(admin: SupabaseClient, name: string, args: Record<string, unknown>): Promise<any> {
  const { data, error } = await admin.rpc(name, args)
  if (!error) return data
  if (CONFLICTS.includes(error.message)) throw new ClientError(409, error.message)
  // Check and foreign key violations: a value the database refused.
  if (error.code === '23514' || error.code === '23503') throw new ClientError(400, 'invalid_input')
  throw error
}

function text(value: unknown, max: number) {
  const result = typeof value === 'string' ? value.trim() : ''
  if (!result || result.length > max) throw new ClientError(400, 'invalid_input')
  return result
}

function uuid(value: unknown) {
  if (typeof value !== 'string' || !UUID.test(value)) throw new ClientError(400, 'invalid_input')
  return value
}

function number(value: unknown, min: number, max: number, whole = false) {
  if (value == null) return null
  const valid = typeof value === 'number' && value >= min && value <= max && (!whole || Number.isInteger(value))
  if (!valid) throw new ClientError(400, 'invalid_input')
  return value
}

async function sha256(value: string | Uint8Array<ArrayBuffer>) {
  const digest = await crypto.subtle.digest('SHA-256', typeof value === 'string' ? new TextEncoder().encode(value) : value)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function reply(status: number, body: unknown) {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
}
