import type { SupabaseClient } from '@supabase/supabase-js'

const BUCKETS = ['previews', 'finals', 'receipts']
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

/**
 * POST { project_id }. Deletes the project and all its files. The user client
 * follows row level security, so it only finds projects the caller owns.
 */
export async function handle(req: Request, user: SupabaseClient, admin: SupabaseClient): Promise<Response> {
  const body = await req.json().catch(() => null)
  const id = body?.project_id
  if (typeof id !== 'string' || !UUID.test(id)) return reply(400, 'invalid_input')

  try {
    const { data: project, error } = await user.from('projects').select('status').eq('id', id).maybeSingle()
    if (error) throw error
    if (!project) return reply(404, 'not_found')
    if (project.status === 'payment_sent') return reply(409, 'payment_waiting')

    // Files first: if this stops halfway the project is still there to try again.
    for (const bucket of BUCKETS) await emptyFolder(admin, bucket, id)

    const { data: deleted, error: deleteError } = await user.from('projects').delete().eq('id', id).select('id')
    if (deleteError) throw deleteError
    if (deleted.length === 0) return reply(409, 'payment_waiting')
    return Response.json({ ok: true })
  } catch (error) {
    console.error(error)
    return reply(500, 'server_error')
  }
}

async function emptyFolder(admin: SupabaseClient, bucket: string, folder: string) {
  for (;;) {
    const { data: files, error } = await admin.storage.from(bucket).list(folder, { limit: 100 })
    if (error) throw error
    if (files.length === 0) return
    const { data: removed, error: removeError } = await admin.storage
      .from(bucket)
      .remove(files.map((file) => `${folder}/${file.name}`))
    if (removeError) throw removeError
    if (removed.length === 0) throw new Error(`Could not empty ${bucket}/${folder}`)
  }
}

function reply(status: number, error: string) {
  return Response.json({ error }, { status })
}
