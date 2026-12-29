import { projects } from './data'

export type Size = 'phone' | 'tablet' | 'desktop'
/** Done for you after the page opens, to get to a sheet or a second step. */
export type Step = { click: string } | { fill: [label: string, value: string] } | { press: string }

export type Screen = {
  id: string
  title: string
  path: string
  /** Leave out for editor pages. */
  signedOut?: boolean
  /** Outside the app, for anyone. */
  open?: boolean
  answers?: 'empty' | 'slow' | 'error'
  steps?: Step[]
  /** It only exists at this size. */
  only?: Size
}

const editor = (key: keyof typeof projects) => `/projects/${projects[key].id}`
const client = (key: keyof typeof projects) => `/c#${projects[key].id}`

const resetCode: Step[] = [{ fill: ['Email', 'you@example.com'] }, { click: 'Email me a code' }]
const resetNew: Step[] = [...resetCode, { fill: ['Code from the email', '12345678'] }, { click: 'Continue' }]
const newPassword: Step[] = [{ click: 'Change password' }, { click: 'Email me a code' }]

export const groups: { title: string; screens: Screen[] }[] = [
  {
    title: 'Landing page',
    screens: [{ id: 'landing', title: 'Landing page', path: '/', signedOut: true, open: true }],
  },
  {
    title: 'Signing in',
    screens: [
      { id: 'sign-in', title: 'Sign in', path: '/signin', signedOut: true },
      { id: 'sign-up', title: 'Create account', path: '/signup', signedOut: true },
      { id: 'sign-up-errors', title: 'Create account, with errors', path: '/signup', signedOut: true, steps: [{ click: 'Create account' }] },
      {
        id: 'sign-up-code',
        title: 'Confirm email',
        path: '/signup',
        signedOut: true,
        steps: [{ fill: ['Your name or studio', 'Sample Studio'] }, { fill: ['Email', 'you@example.com'] }, { fill: ['Password', 'sample-only'] }, { click: 'Create account' }],
      },
      { id: 'reset', title: 'Reset password', path: '/reset-password', signedOut: true },
      { id: 'reset-code', title: 'Reset password, code', path: '/reset-password', signedOut: true, steps: resetCode },
      { id: 'reset-new', title: 'Reset password, new password', path: '/reset-password', signedOut: true, steps: resetNew },
      { id: 'reset-done', title: 'Reset password, done', path: '/reset-password', signedOut: true, steps: [...resetNew, { fill: ['New password', 'sample-only'] }, { click: 'Change password' }] },
    ],
  },
  {
    title: 'How it works',
    screens: [
      { id: 'how-it-works', title: 'How it works', path: '/how-it-works', signedOut: true },
      { id: 'how-it-works-pay', title: 'How it works, paying', path: '/how-it-works', signedOut: true, steps: [{ click: 'Pay' }] },
    ],
  },
  {
    title: 'Privacy and terms',
    screens: [
      { id: 'privacy', title: 'Privacy Policy', path: '/privacy', signedOut: true, open: true },
      { id: 'terms', title: 'Terms of Service', path: '/terms', signedOut: true, open: true },
    ],
  },
  {
    title: 'Editor pages',
    screens: [
      { id: 'projects', title: 'Projects', path: '/' },
      { id: 'projects-empty', title: 'Projects, new user', path: '/', answers: 'empty' },
      { id: 'projects-loading', title: 'Projects, loading', path: '/', answers: 'slow' },
      { id: 'projects-error', title: 'Projects, didn’t load', path: '/', answers: 'error' },
      { id: 'search', title: 'Search and shortcuts', path: '/', only: 'desktop', steps: [{ press: 'k' }] },
      { id: 'new-project', title: 'New project', path: '/projects/new' },
      { id: 'new-project-errors', title: 'New project, with errors', path: '/projects/new', steps: [{ click: 'Create project' }] },
      { id: 'edit-project', title: 'Edit project', path: `${editor('draft')}/edit` },
      { id: 'payments', title: 'Payments', path: '/payments' },
      { id: 'payments-empty', title: 'Payments, nothing yet', path: '/payments', answers: 'empty' },
      { id: 'notifications', title: 'Notifications', path: '/notifications' },
      { id: 'notifications-empty', title: 'Notifications, nothing yet', path: '/notifications', answers: 'empty' },
      { id: 'settings', title: 'Settings', path: '/settings' },
      { id: 'settings-account', title: 'Settings, account', path: '/settings/account' },
      { id: 'settings-payments', title: 'Settings, getting paid', path: '/settings/payments' },
      { id: 'settings-notifications', title: 'Settings, notifications', path: '/settings/notifications' },
      { id: 'settings-appearance', title: 'Settings, appearance', path: '/settings/appearance' },
      { id: 'settings-help', title: 'Settings, help and privacy', path: '/settings/help' },
      { id: 'sheet-password', title: 'Change password', path: '/settings/account', steps: newPassword.slice(0, 1) },
      { id: 'sheet-password-code', title: 'Change password, code', path: '/settings/account', steps: newPassword },
      {
        id: 'sheet-password-done',
        title: 'Change password, done',
        path: '/settings/account',
        steps: [...newPassword, { fill: ['Code from the email', '12345678'] }, { fill: ['New password', 'sample-only'] }, { click: 'Change password' }],
      },
      { id: 'sheet-sign-out', title: 'Sign out', path: '/settings', steps: [{ click: 'Sign out' }] },
      { id: 'not-found', title: 'Page not found', path: '/nothing-here' },
    ],
  },
  {
    title: 'Editor project, step by step',
    screens: [
      { id: 'project-draft', title: 'Draft', path: editor('draft') },
      { id: 'project-brief-sent', title: 'Brief with client', path: editor('briefSent') },
      { id: 'project-brief-approved', title: 'Brief approved', path: editor('briefApproved') },
      { id: 'project-review', title: 'In review, image', path: editor('review') },
      { id: 'project-video', title: 'In review, video', path: editor('video') },
      { id: 'project-changes', title: 'Changes requested', path: editor('changes') },
      { id: 'project-needs-fee', title: 'Extra round requested', path: editor('needsFee') },
      { id: 'project-fee-offered', title: 'Waiting on add-on fee', path: editor('feeOffered') },
      { id: 'project-approved', title: 'Waiting for payment', path: editor('approved') },
      { id: 'project-payment', title: 'Payment to confirm', path: editor('paymentSent') },
      { id: 'project-refused', title: 'Payment not received', path: editor('refused') },
      { id: 'project-paid', title: 'Paid', path: editor('paid') },
      { id: 'project-loading', title: 'Project, loading', path: editor('review'), answers: 'slow' },
    ],
  },
  {
    title: 'Editor pop-ups',
    screens: [
      { id: 'sheet-message', title: 'Message for your client', path: editor('briefSent'), steps: [{ click: 'Copy message' }] },
      { id: 'sheet-take-back', title: 'Take back the brief', path: editor('briefSent'), steps: [{ click: 'Take back to edit' }] },
      { id: 'sheet-upload', title: 'Upload a version', path: editor('briefApproved'), steps: [{ click: 'Upload preview' }] },
      { id: 'sheet-final', title: 'Add the final file', path: editor('review'), steps: [{ click: 'Add final file' }] },
      { id: 'sheet-comments', title: 'Comments', path: editor('review'), only: 'phone', steps: [{ click: 'Open comments' }] },
      { id: 'sheet-fee', title: 'Set an add-on fee', path: editor('needsFee'), steps: [{ click: 'Set add-on fee' }] },
      { id: 'sheet-confirm', title: 'Confirm payment', path: editor('paymentSent'), steps: [{ click: 'Confirm payment' }] },
      { id: 'sheet-receipt', title: 'View the receipt', path: editor('paid'), steps: [{ click: 'View receipt' }] },
      { id: 'sheet-not-received', title: 'Payment not received', path: editor('paymentSent'), steps: [{ click: 'Not received' }] },
      { id: 'sheet-revoke', title: 'Revoke link', path: editor('briefSent'), steps: [{ click: 'Revoke link' }] },
      { id: 'sheet-delete', title: 'Delete project', path: editor('draft'), steps: [{ click: 'Delete project' }] },
    ],
  },
  {
    title: 'Emails to clients',
    screens: [
      { id: 'email-brief', title: 'Brief ready', path: '/kitexample/email/brief_ready' },
      { id: 'email-preview', title: 'Preview ready', path: '/kitexample/email/preview_ready' },
      { id: 'email-fee', title: 'Add-on fee', path: '/kitexample/email/addon_fee' },
      { id: 'email-refused', title: 'Payment not received', path: '/kitexample/email/payment_not_received' },
      { id: 'email-paid', title: 'Payment confirmed', path: '/kitexample/email/payment_confirmed' },
    ],
  },
  {
    title: 'Client link, step by step',
    screens: [
      { id: 'client-brief', title: 'Approve the brief', path: client('briefSent') },
      { id: 'client-waiting', title: 'Waiting for the first preview', path: client('briefApproved') },
      { id: 'client-review', title: 'Review an image', path: client('review') },
      { id: 'client-video', title: 'Review a video', path: client('video') },
      { id: 'client-changes', title: 'Changes being made', path: client('changes') },
      { id: 'client-needs-fee', title: 'Fee being set', path: client('needsFee') },
      { id: 'client-fee', title: 'Accept or decline a fee', path: client('feeOffered') },
      { id: 'client-pay', title: 'Pay', path: client('approved') },
      { id: 'client-refused', title: 'Payment not received', path: client('refused') },
      { id: 'client-checking', title: 'Payment being checked', path: client('paymentSent') },
      { id: 'client-paid', title: 'Paid and unlocked', path: client('paid') },
      { id: 'ask-paid-receipt', title: 'View the receipt', path: client('paid'), steps: [{ click: 'View receipt' }] },
      { id: 'client-comments', title: 'Comments tab', path: client('review'), only: 'phone', steps: [{ click: 'Comments' }] },
      { id: 'client-brief-tab', title: 'Brief tab', path: client('review'), only: 'phone', steps: [{ click: 'Brief' }] },
      { id: 'client-loading', title: 'Loading', path: client('review'), answers: 'slow' },
      { id: 'client-bad-link', title: 'Link doesn’t work', path: '/c#replaced' },
    ],
  },
  {
    title: 'Client pop-ups',
    screens: [
      { id: 'ask-brief', title: 'Approve the brief', path: client('briefSent'), steps: [{ click: 'Approve brief' }] },
      { id: 'ask-comment', title: 'Add a comment', path: client('review'), only: 'phone', steps: [{ click: 'Add comment' }] },
      { id: 'ask-approve', title: 'Approve a version', path: client('review'), steps: [{ click: 'Approve' }] },
      { id: 'ask-changes', title: 'Request changes', path: client('review'), steps: [{ click: 'Request changes' }] },
      { id: 'ask-accept', title: 'Accept the fee', path: client('feeOffered'), steps: [{ click: 'Accept fee' }] },
      { id: 'ask-decline', title: 'Decline the fee', path: client('feeOffered'), steps: [{ click: 'Decline' }] },
      { id: 'ask-receipt', title: 'Send a receipt', path: client('approved'), steps: [{ click: 'Send receipt' }] },
    ],
  },
]

// Everything but the public pages is in the app.
for (const screen of groups.flatMap((group) => group.screens)) {
  if (!screen.open && !/^\/(c#|kitexample)/.test(screen.path)) screen.path = `/webapp${screen.path}`
}

export const screens = groups.flatMap((group) => group.screens)
