import { withSupabase } from '@supabase/server'
import { handle } from './handler.ts'

export default {
  fetch: withSupabase({ auth: 'user' }, (req, ctx) => handle(req, ctx.supabase, ctx.supabaseAdmin)),
}
