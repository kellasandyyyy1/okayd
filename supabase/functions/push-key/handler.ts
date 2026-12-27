import type { SupabaseClient } from '@supabase/supabase-js'
import { createKeys } from '../_shared/webpush.ts'

/**
 * The public key a browser needs to turn on notifications. The pair is made the
 * first time anyone asks, and the private half never leaves the server.
 */
export async function handle(admin: SupabaseClient): Promise<Response> {
  try {
    let key = await rpc(admin, 'get_push_key')
    if (!key) {
      const { public_key, private_key } = await createKeys()
      // Answers with the first pair saved, if two people got here together.
      key = await rpc(admin, 'create_push_key', { p_public: public_key, p_private: private_key })
    }
    return Response.json({ key })
  } catch (error) {
    console.error(error)
    return Response.json({ error: 'server_error' }, { status: 500 })
  }
}

async function rpc(admin: SupabaseClient, name: string, args?: Record<string, unknown>): Promise<string | null> {
  const { data, error } = await admin.rpc(name, args)
  if (error) throw error
  return data
}
