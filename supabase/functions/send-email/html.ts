import { messageText, type MessageFacts, type MessageKind } from '../_shared/messages.ts'

// The designed version of a client email. Same look as the account emails in
// supabase/templates: tables and inline styles, because email apps ignore the rest.

export type Design = MessageFacts & { editor: string; link: string; picture?: string }

const FONT = "font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Segoe UI',Roboto,Helvetica,Arial,sans-serif"
const INK = 'color:#0a0a0a'
const MUTED = 'color:#636366'
const TABLE = 'role="presentation" cellpadding="0" cellspacing="0" border="0"'

function words(kind: MessageKind, { version, final_ready }: MessageFacts): { title: string; next: string; button: string } {
  switch (kind) {
    case 'brief_ready':
      return { title: 'Your brief is ready', next: 'Approve or comment', button: 'Read the brief' }
    case 'preview_ready':
      return { title: `Version ${version} is ready`, next: 'Approve or ask for changes', button: 'See the preview' }
    case 'addon_fee':
      return { title: 'There’s an add-on fee', next: 'Accept or decline', button: 'See the fee' }
    case 'payment_not_received':
      return { title: 'Payment not found yet', next: 'Send a new receipt', button: 'Read the note' }
    case 'payment_confirmed':
      return final_ready
        ? { title: 'Payment confirmed', next: 'Download your file', button: 'Get the final file' }
        : { title: 'Payment confirmed', next: 'Wait for the final file', button: 'Open the project' }
  }
}

export function messageHtml(kind: MessageKind, design: Design): string {
  const { title, next, button } = words(kind, design)
  const { editor, link, picture } = design
  const rows = [
    ['Project', design.title],
    ...(kind === 'preview_ready' ? [['Version', String(design.version)]] : []),
    ...(editor ? [['From', editor]] : []),
    ['Next step', next],
  ]
  const href = escape(link)

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light dark">
    <meta name="supported-color-schemes" content="light dark">
    <meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
    <title>${escape(title)}</title>
    <style>
      :root { color-scheme: light dark; }
      @media (prefers-color-scheme: dark) {
        .page { background-color: #000000 !important; }
        .card { background-color: #1c1c1e !important; }
        .tile { background-color: #2c2c2e !important; }
        .line { border-color: #48484a !important; }
        .ink { color: #f5f5f5 !important; }
        .muted { color: #aeaeb2 !important; }
        .button { background-color: #f5f5f5 !important; }
        .button-text { color: #0a0a0a !important; }
      }
    </style>
  </head>
  <body class="page" style="margin:0;padding:0;background-color:#f4f4f5;-webkit-text-size-adjust:100%">
    <table class="page" ${TABLE} width="100%" bgcolor="#f4f4f5" style="background-color:#f4f4f5">
      <tr>
        <td class="ink" align="center" style="padding:36px 12px 20px;${FONT};font-size:22px;line-height:28px;font-weight:700;letter-spacing:-0.6px;${INK}">okayd</td>
      </tr>
      <tr>
        <td align="center" style="padding:0 12px 48px">
          <table class="card" ${TABLE} width="100%" align="center" bgcolor="#ffffff" style="width:100%;max-width:520px;background-color:#ffffff;border-radius:32px">
            <tr>
              <td align="center" style="padding:40px 24px 36px">
                <table ${TABLE} width="100%" style="width:100%">${
                  picture
                    ? `
                  <tr>
                    <td class="muted" align="center" style="padding:0 0 28px;${FONT};font-size:12px;line-height:16px;${MUTED}"><img src="${escape(picture)}" width="88" height="88" alt="Kay, the okayd mascot" style="display:block;width:88px;height:88px;margin:0 auto;border:0"></td>
                  </tr>`
                    : ''
                }
                  <tr>
                    <td class="ink" align="center" style="${FONT};font-size:28px;line-height:34px;font-weight:700;letter-spacing:-0.6px;${INK}">${escape(title)}</td>
                  </tr>
                  <tr>
                    <td class="muted" align="center" style="padding:10px 8px 0;${FONT};font-size:17px;line-height:25px;word-break:break-word;${MUTED}">${escape(messageText(kind, design))}</td>
                  </tr>
                  <tr>
                    <td style="padding:28px 0 0">
                      <table class="tile" ${TABLE} width="100%" bgcolor="#f4f4f5" style="width:100%;background-color:#f4f4f5;border-radius:22px">
                        <tr>
                          <td style="padding:6px 20px">
                            <table ${TABLE} width="100%" style="width:100%">${rows
                              .map(([label, value], i) => {
                                const line = i ? 'border-top:1px solid #dcdce0;' : ''
                                return `
                              <tr>
                                <td class="muted line" valign="top" style="${line}padding:14px 16px 14px 0;${FONT};font-size:15px;line-height:21px;white-space:nowrap;${MUTED}">${label}</td>
                                <td class="ink line" align="right" valign="top" style="${line}padding:14px 0;${FONT};font-size:15px;line-height:21px;font-weight:600;word-break:break-word;${INK}">${escape(value)}</td>
                              </tr>`
                              })
                              .join('')}
                            </table>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td align="center" style="padding:28px 0 0">
                      <table ${TABLE} width="100%" style="width:100%">
                        <tr>
                          <td class="button" align="center" bgcolor="#0a0a0a" style="background-color:#0a0a0a;border-radius:28px"><a class="button-text" href="${href}" style="display:block;padding:16px 24px;${FONT};font-size:17px;line-height:24px;font-weight:600;text-decoration:none;color:#ffffff">${button}</a></td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td class="muted" align="center" style="padding:24px 0 0;${FONT};font-size:14px;line-height:20px;word-break:break-word;${MUTED}">Your link is private, so please don’t share it. Questions? Just reply to this email.</td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
`
}

/** Names and titles are typed by people, so they must never turn into markup. */
function escape(text: string) {
  return text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`)
}
