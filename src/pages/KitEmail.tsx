// The designed client emails for /kitexample. Only while developing.
import { useParams } from 'react-router'
import type { MessageKind } from '../../supabase/functions/_shared/messages.ts'
import { messageHtml } from '../../supabase/functions/send-email/html.ts'

export default function KitEmail() {
  const kind = useParams().kind as MessageKind
  const html = messageHtml(kind, {
    client_name: 'Ana',
    title: 'Wedding highlight video',
    version: 2,
    final_ready: true,
    editor: 'Sample Studio',
    link: `${location.origin}/c#sample`,
    picture: '/email/kay.png',
  })
  // Sandboxed, so the sample button goes nowhere.
  return <iframe title="Email" sandbox="" srcDoc={html} className="block h-dvh w-full border-0" />
}
