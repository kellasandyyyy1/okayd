import { withSupabase } from '@supabase/server'
import { gmail } from './gmail.ts'
import { handle } from './handler.ts'

// Server secrets, listed in functions/.env.example.
const address = Deno.env.get('GMAIL_ADDRESS')
const password = Deno.env.get('GMAIL_APP_PASSWORD')
const supabaseUrl = Deno.env.get('SUPABASE_URL') // always there

const setup = {
  appUrl: Deno.env.get('APP_URL'),
  send: address && password ? gmail(address, password) : undefined,
  // The same public picture the account emails use.
  picture: supabaseUrl && `${supabaseUrl}/storage/v1/object/public/email/kay.png`,
}

export default {
  fetch: withSupabase({ auth: 'user' }, (req, ctx) => handle(req, ctx.supabase, ctx.supabaseAdmin, setup)),
}
