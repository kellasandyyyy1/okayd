import type { SupabaseClient } from '@supabase/supabase-js'
import { PushRefused, send, type Device, type Keys } from '../_shared/webpush.ts'

export type Push = {
  /** Who push services can contact about these messages: a web address. */
  subject: string
  request: typeof fetch
  /** Finishes after the client already has their answer. */
  background: (work: Promise<void>) => void
}

type Waiting = { project_id: string; kind: string; title: string; client_name: string; keys: Keys; devices: Device[] }

const did: Record<string, string> = {
  brief_approved: 'approved the brief',
  changes_requested: 'asked for changes',
  extra_round_requested: 'wants an extra round',
  fee_accepted: 'accepted your add-on fee',
  fee_declined: 'declined your add-on fee',
  version_approved: 'approved the final version',
  payment_sent: 'sent a payment receipt',
}

/**
 * Tells the editor's devices what the client just did. Shows on lock screens, so
 * never an amount, a reference number or a file.
 */
export async function pushLatest(admin: SupabaseClient, project: string, { subject, request }: Push) {
  try {
    // Nothing when that type is off, no device is on, or the editor already saw it.
    const { data, error } = await admin.rpc('take_push', { p_project: project })
    if (error) throw error
    const waiting = data as Waiting | null
    if (!waiting || !did[waiting.kind]) return
    const message = {
      title: `${waiting.client_name} ${did[waiting.kind]}`,
      body: waiting.kind === 'payment_sent' ? `${waiting.title}. Check your GCash or bank app first.` : waiting.title,
      path: `/projects/${waiting.project_id}`,
      tag: `${waiting.project_id}:${waiting.kind}`,
    }
    await Promise.all(
      waiting.devices.map(async (device) => {
        try {
          if ((await send(device, message, waiting.keys, subject, request)) === 'gone') await admin.rpc('forget_push_device', { p_endpoint: device.endpoint })
        } catch (failure) {
          // The others still get theirs. Never the full error: it can quote the device's address.
          console.error(`Push through ${new URL(device.endpoint).host} failed: ${reason(failure)}`)
        }
      }),
    )
  } catch (failure) {
    // The client's action went through, and it's in the editor's list either way.
    console.error(failure)
  }
}

function reason(failure: unknown) {
  if (failure instanceof PushRefused) return `status ${failure.status}`
  return failure instanceof Error ? failure.name : 'unknown'
}
