import type { SupabaseClient } from '@supabase/supabase-js'
import { messageSubject, messageText, type MessageFacts, type MessageKind } from '../_shared/messages.ts'
import type { SendEmail } from './email.ts'
import { messageHtml } from './html.ts'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const KINDS: MessageKind[] = ['brief_ready', 'preview_ready', 'addon_fee', 'payment_not_received', 'payment_confirmed']

/** The first two are missing until the secrets are added. Editors can still copy the message. */
export type Setup = { appUrl?: string; send?: SendEmail; picture?: string }

type Ready = MessageFacts & { id: string; to: string; reply_to: string; editor_name: string; token: string }

/**
 * POST { project_id, kind }. Emails the project's client the standard message. The
 * request can't set the text, the link or the address: those come from the database.
 */
export async function handle(req: Request, user: SupabaseClient, admin: SupabaseClient, { appUrl, send, picture }: Setup): Promise<Response> {
  const body = await req.json().catch(() => null)
  const { project_id: project, kind } = body ?? {}
  if (typeof project !== 'string' || !UUID.test(project) || !KINDS.includes(kind)) return reply(400, 'invalid_input')
  if (!appUrl || !send) return reply(503, 'email_not_set_up')

  try {
    // Checks the owner, the project's status and the limits, and logs the try.
    const { data, error } = await user.rpc('begin_client_email', { p_project: project, p_kind: kind })
    if (error) throw error
    if (data.error) return reply(data.error === 'email_limit' ? 429 : 409, data.error)
    const ready = data as Ready

    const editor = oneLine(ready.editor_name)
    const link = `${new URL(appUrl).origin}/c#${ready.token}`
    let failure: string | null = null
    try {
      await send({
        fromName: editor ? `${editor} via Okayd` : 'Okayd',
        replyTo: ready.reply_to,
        to: ready.to,
        subject: oneLine(messageSubject(kind, ready)),
        text: [messageText(kind, ready), link, editor].filter(Boolean).join('\n\n') + '\n',
        html: messageHtml(kind, { ...ready, editor, link, picture }),
      })
    } catch (problem) {
      failure = reason(problem)
      console.error(`Email ${ready.id} failed: ${failure}`)
    }
    const { error: unlogged } = await admin.rpc('finish_client_email', { p_id: ready.id, p_error: failure })
    if (unlogged) console.error(unlogged) // the email itself went out, or didn't, either way
    return failure ? reply(502, 'email_failed') : Response.json({ ok: true })
  } catch (error) {
    console.error(error)
    return reply(500, 'server_error')
  }
}

/** Codes only, like "EAUTH 535". The full text can quote addresses. */
function reason(problem: unknown) {
  const { code, responseCode } = (problem ?? {}) as { code?: unknown; responseCode?: unknown }
  return [code, responseCode].filter((part) => typeof part === 'string' || typeof part === 'number').join(' ').slice(0, 60) || 'unknown'
}

function oneLine(text: string) {
  return text.replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ').trim()
}

function reply(status: number, error: string) {
  return Response.json({ error }, { status })
}
