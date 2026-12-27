/** The text is for apps that don't show designs. No way to attach anything, on purpose. */
export type Email = { fromName: string; replyTo: string; to: string; subject: string; text: string; html: string }

/**
 * Anything that can deliver an email. To move to a domain service later, write
 * another one of these next to gmail.ts and use it in index.ts. Nothing else changes.
 */
export type SendEmail = (email: Email) => Promise<void>
