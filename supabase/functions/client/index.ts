import { withSupabase } from '@supabase/server'
import { handle } from './handler.ts'

declare const EdgeRuntime: { waitUntil(work: Promise<unknown>): void }

const push = {
  subject: Deno.env.get('SUPABASE_URL')!,
  request: fetch,
  background: (work: Promise<void>) => EdgeRuntime.waitUntil(work),
}

// Clients have no account, so there is no user JWT to verify (see verify_jwt in
// config.toml). The private token in the request body is checked in handler.ts.
export default {
  fetch: withSupabase({ auth: 'publishable' }, (req, ctx) => handle(req, ctx.supabaseAdmin, push)),
}
