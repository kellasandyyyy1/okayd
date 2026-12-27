// What clients are told. The app shows it for copying and the server emails it,
// so both always say the same thing. Amounts stay on the project page.

export type MessageKind = 'brief_ready' | 'preview_ready' | 'addon_fee' | 'payment_not_received' | 'payment_confirmed'
export type MessageFacts = { client_name: string; title: string; version: number; final_ready: boolean }

export function messageText(kind: MessageKind, { client_name: name, title, version, final_ready }: MessageFacts): string {
  switch (kind) {
    case 'brief_ready':
      return `Hi ${name}, the brief for “${title}” is ready. Please read it and approve it, or leave a comment if something should change.`
    case 'preview_ready':
      return `Hi ${name}, version ${version} of “${title}” is ready to preview. You can comment on it, ask for changes or approve it.`
    case 'addon_fee':
      return `Hi ${name}, the extra round of changes on “${title}” has an add-on fee. You can see it and accept or decline here.`
    case 'payment_not_received':
      return `Hi ${name}, I couldn’t find your payment for “${title}” yet. My note is on the project page, and you can send a new receipt there.`
    case 'payment_confirmed':
      return `Hi ${name}, your payment for “${title}” is confirmed. Thank you! ${final_ready ? 'You can download the final file here.' : 'I’ll let you know when the final file is ready to download.'}`
  }
}

export function messageSubject(kind: MessageKind, { title, version }: MessageFacts): string {
  switch (kind) {
    case 'brief_ready':
      return `Brief ready: ${title}`
    case 'preview_ready':
      return `Version ${version} ready: ${title}`
    case 'addon_fee':
      return `Add-on fee for ${title}`
    case 'payment_not_received':
      return `Payment not received: ${title}`
    case 'payment_confirmed':
      return `Payment confirmed: ${title}`
  }
}
