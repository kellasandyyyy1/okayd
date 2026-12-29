import { functionError } from './api'
import { key, supabase, url } from './supabase'
import type { ClientProject, PaymentMethod } from './types'
import { send, type UploadOptions } from './upload'

/** Everything a client can do, through the "client" Edge Function. */
async function call<T>(body: Record<string, unknown> | FormData): Promise<T> {
  const { data, error } = await supabase.functions.invoke('client', { body })
  if (error) throw await functionError(error)
  return data as T
}

// Every view signs new preview links. Keep the first while it's fresh, so a
// refresh doesn't restart a playing video.
const FRESH_MS = 50 * 60 * 1000
const previews = new Map<string, { url: string; until: number }>()

/** null when the link doesn't work, or stopped working. */
export async function viewProject(token: string) {
  const project = await call<ClientProject>({ token, action: 'view' }).catch((error) => {
    if (error?.code === 'not_found') return null
    throw error
  })
  if (!project) return null
  for (const version of project.versions) {
    if (version.preview_url && (previews.get(version.id)?.until ?? 0) < Date.now()) {
      previews.set(version.id, { url: version.preview_url, until: Date.now() + FRESH_MS })
    }
  }
  return project
}

export async function previewUrl(versionId: string) {
  const url = previews.get(versionId)?.url
  if (!url) throw new Error('No preview link')
  return url
}

export type CommentInput = { version_id: string | null; body: string; time_ms?: number; pin_x?: number; pin_y?: number }

export const sendComment = (token: string, input: CommentInput) => call({ token, action: 'comment', ...input })
export const approveBrief = (token: string) => call({ token, action: 'approve_brief' })
export const approveVersion = (token: string, version_id: string) => call({ token, action: 'approve_version', version_id })
export const requestChanges = (token: string, version_id: string, note: string | null) => call({ token, action: 'request_changes', version_id, note })
export const answerFee = (token: string, accept: boolean, fee: number) => call({ token, action: 'answer_fee', accept, fee })
/** The receipt behind the confirmed payment. */
export const getReceipt = (token: string) => call<{ url: string; pdf: boolean }>({ token, action: 'receipt' })
export const getDownload = (token: string) => call<{ url: string }>({ token, action: 'download' })

export async function submitPayment(token: string, method: PaymentMethod, reference: string, receipt: File, sendAnyway: boolean, options: UploadOptions) {
  const form = new FormData()
  for (const [name, value] of Object.entries({ token, action: 'submit_payment', method, reference, send_anyway: String(sendAnyway) })) form.set(name, value)
  form.set('receipt', receipt)
  const { ok, data } = await send(`${url}/functions/v1/client`, { apikey: key }, form, options)
  if (!ok) throw { code: (data as { error?: string } | null)?.error }
}
