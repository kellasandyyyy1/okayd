import nodemailer from 'nodemailer'
import type { SendEmail } from './email.ts'

/** Gmail always sends from its own address, so only the name in front of it changes. */
export function gmail(address: string, appPassword: string): SendEmail {
  const transport = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465, // Supabase blocks 25 and 587
    secure: true,
    // Google shows app passwords in groups of four.
    auth: { user: address, pass: appPassword.replace(/\s/g, '') },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  })
  return async ({ fromName, replyTo, to, subject, text, html }) => {
    // As objects, so a name or address with commas in it stays one recipient.
    await transport.sendMail({ from: { name: fromName, address }, replyTo: { name: '', address: replyTo }, to: { name: '', address: to }, subject, text, html })
  }
}
