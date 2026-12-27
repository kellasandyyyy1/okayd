import { withSupabase } from '@supabase/server'
import { handle } from './handler.ts'

export default {
  fetch: withSupabase({ auth: 'user' }, (_req, ctx) => handle(ctx.supabaseAdmin)),
}
