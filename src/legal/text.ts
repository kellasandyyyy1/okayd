import { address, contact, CONTACT_EMAIL, operator } from './details'

/** A string is a paragraph, a list is a bulleted list. */
export type Section = { id: string; title: string; body: (string | string[])[]; links?: { label: string; href: string }[] }
export type Document = { title: string; intro: string; short: string[]; sections: Section[] }

const write = CONTACT_EMAIL ? [{ label: `Email ${CONTACT_EMAIL}`, href: `mailto:${CONTACT_EMAIL}` }] : undefined

// Every line here describes what the code really does. When the app starts to
// collect, share or keep something else, change this first.
export const privacy: Document = {
  title: 'Privacy Policy',
  intro: 'What okayd knows about you, why, who else sees it, and how to have it corrected or deleted.',
  short: [
    'We only collect what’s needed to run your projects.',
    'No ads, no analytics, no tracking, and we never sell your data.',
    'We never hold money, and never ask for a PIN or a GCash, Maya or bank password.',
    'You can ask for a copy of your data, a correction or deletion at any time.',
  ],
  sections: [
    {
      id: 'who',
      title: 'Who we are',
      body: [
        `okayd is run by ${operator}, ${address}. For anything about privacy, write to ${contact}.`,
        'Editors use okayd to share work with their own clients. For what an editor adds about a client, the editor decides why it’s collected and okayd stores it for them. For editor accounts and for running the service, okayd is responsible. We follow the Philippine Data Privacy Act of 2012 (Republic Act No. 10173).',
      ],
      links: write,
    },
    {
      id: 'editors',
      title: 'What we collect from editors',
      body: [
        [
          'Account: your name or studio, email address and password. The password is stored scrambled, so nobody can read it.',
          'Payment details you choose to add: account name, GCash or Maya number, bank and account number, and a QR code.',
          'Projects: client names and emails, briefs, links, prices, previews, final files, notes and comments.',
          'Notifications: your choices and, if you turn them on for a device, the address your browser gives us to reach it.',
        ],
      ],
    },
    {
      id: 'clients',
      title: 'What we collect from clients',
      body: [
        'Clients don’t need an account. Your editor gives us your name and, if they want okayd to email you, your email address. When you use your private link, we save:',
        [
          'Your comments, change requests, approvals and answers about fees, with the time.',
          'Your payment method, reference number and the receipt you upload.',
        ],
        'Anyone who has your private link can open the project, and see your receipt once the payment is confirmed, so share it with care. Your editor can replace or turn off the link.',
        'Receipts can show more than they need to. Cover your balance and other details before you upload one.',
      ],
    },
    {
      id: 'technical',
      title: 'Technical information',
      body: [
        'To stop abuse of client links, we turn your internet (IP) address into a scrambled code, count requests with it, and clear old counts after about a day.',
        'Like most online services, the company that hosts our data also keeps activity logs for a limited time. They can include IP addresses, browser type, the time and, for sign-ins, the email address. We use them to fix problems and keep accounts safe.',
      ],
    },
    {
      id: 'why',
      title: 'Why we use it',
      body: [
        [
          'To provide what you asked for: accounts, projects, files, comments, approvals and receipts.',
          'To send codes, security alerts, and the messages an editor chooses to send to a client.',
          'To keep okayd safe and working. This is our legitimate interest.',
          'With your permission, to send notifications to your device. You can turn them off in Settings.',
          'To meet legal duties, when the law requires it.',
        ],
        'We don’t use your files or messages for advertising or to train AI, and no decision about you is made by a computer alone.',
      ],
    },
    {
      id: 'sharing',
      title: 'Who else sees it',
      body: [
        [
          'The other side of your project. Clients see the editor’s name, work and, once they approve it, payment details. Editors see their client’s comments, decisions and receipts.',
          'Supabase, which stores our database, files and accounts.',
          'Google (Gmail), which delivers our emails.',
          'Google Drive, only when an editor shares a preview from there. The preview loads from Google, which sees your visit like on any Google page and may use its own cookies.',
          'Your browser’s notification service, such as Google, Apple, Mozilla or Microsoft, if you turn notifications on. The text is encrypted, so they can’t read it.',
          'Authorities, only when the law requires it.',
        ],
        'We open a project’s content only when we need to: to help you, fix a problem, look into a report, or follow the law.',
        'Our data is stored in Frankfurt, Germany, and these companies may handle data in other countries too. That means your information leaves the Philippines. We stay responsible for it.',
      ],
    },
    {
      id: 'keeping',
      title: 'How long we keep it',
      body: [
        [
          'Projects stay until the editor deletes them. Deleting one also removes its files, comments, receipts and payment records.',
          'Accounts stay until you ask us to delete yours. We do that within 30 days, together with your projects.',
          'Backups may hold deleted data for a short time before they’re replaced.',
          'We may keep something longer if the law requires it or it’s needed for a dispute.',
        ],
        'We can’t take back emails already sent or files someone has downloaded.',
      ],
    },
    {
      id: 'device',
      title: 'Cookies and storage on your device',
      body: [
        'okayd doesn’t use advertising or tracking cookies. It saves a few things in your browser because it needs them to work:',
        [
          'Your sign-in, so you stay signed in.',
          'Light or dark mode, whether notifications are on, and which comments you’ve seen.',
          'Unfinished text, for up to 30 days. Payment details you’re typing are forgotten when you close the tab.',
          'The number of rows in a list, so pages don’t jump while loading.',
        ],
        'Our hosting company may set a short-lived security cookie to block harmful traffic. Clearing your browser’s site data removes all of this and signs you out.',
      ],
    },
    {
      id: 'safety',
      title: 'How we protect it',
      body: [
        'Connections are encrypted. Files are private and open only through links that expire. Each editor can reach only their own projects. Changing a password needs a code from your email and signs out your other devices.',
        'No service is perfectly safe. If a breach puts you at real risk, we’ll tell you and the National Privacy Commission within 72 hours of knowing about it, as the law requires.',
      ],
    },
    {
      id: 'rights',
      title: 'Your rights',
      body: [
        'Under the Data Privacy Act you can:',
        [
          'Be told how your data is used, and get a copy of it, including in a common digital format.',
          'Have mistakes corrected.',
          'Object to its use, or take back a permission you gave.',
          'Have it blocked, removed or deleted.',
          'Claim compensation if you were harmed by its misuse.',
          'Complain to the National Privacy Commission.',
        ],
        `Write to ${contact}. We’ll answer within 30 days, and may ask you to show it’s really you. Clients can also ask their editor, who can delete the project.`,
      ],
      links: [...(write ?? []), { label: 'National Privacy Commission', href: 'https://privacy.gov.ph' }],
    },
    {
      id: 'age',
      title: 'Children',
      body: ['okayd is for people 18 and older. If you think a child has given us personal information, tell us and we’ll delete it.'],
    },
    {
      id: 'changes',
      title: 'Changes to this policy',
      body: ['The date at the top shows the latest version. If a change matters to you, we’ll tell account holders by email or in okayd before it starts.'],
    },
  ],
}

export const terms: Document = {
  title: 'Terms of Service',
  intro: 'The agreement between you and okayd when you use it, as an editor or as a client.',
  short: [
    'okayd helps editors and clients agree on work. It isn’t part of their deal.',
    'Clients pay editors directly. We never receive, hold or refund money.',
    'You keep the rights to your work.',
    'Use okayd honestly, and keep your own copies of important files.',
  ],
  sections: [
    {
      id: 'agreement',
      title: 'About these terms',
      body: [
        `okayd is run by ${operator}, ${address}. By creating an account or using a private client link, you agree to these terms. If you don’t agree, please don’t use okayd.`,
        'You need to be at least 18. If you use okayd for a business, you confirm that you may agree for it.',
      ],
    },
    {
      id: 'account',
      title: 'Your account',
      body: [
        [
          'Give correct information and keep it up to date.',
          'Keep your password and email codes to yourself. We’ll never ask you for them.',
          'You’re responsible for what happens in your account. Tell us right away if someone else got in.',
        ],
      ],
    },
    {
      id: 'editors',
      title: 'If you’re an editor',
      body: [
        [
          'You decide the brief, price, revisions and delivery, and you’re responsible for the work.',
          'Only add a client’s details if you’re allowed to, and tell them you use okayd.',
          'Use your own payment details, and check that money has really arrived before you confirm a payment.',
          'You take care of your own taxes, receipts and invoices.',
        ],
      ],
    },
    {
      id: 'clients',
      title: 'If you’re a client',
      body: [
        [
          'Your private link works like a key. Anyone who has it can comment, approve and ask for changes in your name.',
          'Approving a brief or a version tells your editor that you accept it. Check carefully first.',
          'Before you pay, check the account name with your editor.',
          'Only send real receipts for payments you made.',
        ],
      ],
    },
    {
      id: 'payments',
      title: 'Payments',
      body: [
        'Clients pay editors directly through GCash, Maya or a bank. okayd isn’t a bank, payment service or escrow. We only show the details an editor adds and store the receipt a client sends.',
        'We don’t check that receipts are real or that money arrived. The editor does that. Final files unlock when the editor confirms the payment.',
        'Refunds, cancellations and late payments are between the editor and the client. For a problem with a transfer, contact GCash, Maya or the bank.',
      ],
    },
    {
      id: 'content',
      title: 'Your work and files',
      body: [
        'You keep all rights to what you upload. You only allow us to store, copy, resize and show it as needed to run okayd for you. That permission ends when it’s deleted, apart from backups that are still being replaced.',
        'Who owns the finished work is for the editor and the client to agree on. Paying or approving in okayd doesn’t transfer copyright by itself, so put it in writing.',
        'okayd isn’t a backup. Keep your own copies.',
      ],
    },
    {
      id: 'use',
      title: 'What isn’t allowed',
      body: [
        [
          'Anything illegal, including fraud, fake receipts and pretending to be someone else.',
          'Uploading work, music, footage or photos you don’t have the right to use.',
          'Sexual content involving minors, threats, or private images shared without permission.',
          'Viruses, spam, or trying to break into, overload or copy okayd or someone else’s projects.',
        ],
      ],
    },
    {
      id: 'reports',
      title: 'Reporting a problem',
      body: [`If something in okayd breaks these terms or uses your work without permission, write to ${contact}. Say who you are, what it is, where you saw it, and why it’s a problem. We’ll look into it, and may remove it.`],
      links: write,
    },
    {
      id: 'ending',
      title: 'Pausing or ending an account',
      body: [
        'You can stop using okayd at any time, and ask us to delete your account.',
        'We may limit or close an account that breaks these terms, puts others at risk, or if the law requires it. When we can, we’ll tell you first, explain why, and give you time to save your files.',
      ],
    },
    {
      id: 'service',
      title: 'The service',
      body: [
        'We work to keep okayd running, but it can be slow, stop for a while or have mistakes. Features may change. If we plan to close okayd, we’ll give you time to download your files.',
        'If we ever charge for okayd, we’ll show you the price first. You won’t be charged unless you agree.',
      ],
    },
    {
      id: 'liability',
      title: 'Our responsibility',
      body: [
        'As far as the law allows, okayd is provided as it is. We aren’t responsible for the work, payments or promises between editors and clients, or for losses we couldn’t reasonably have expected.',
        'Nothing here takes away rights the law gives you, or our responsibility for fraud, gross negligence or anything else the law doesn’t let us limit.',
      ],
    },
    {
      id: 'law',
      title: 'Law and disputes',
      body: [`These terms follow the laws of the Philippines. If there’s a problem, write to ${contact} first so we can try to solve it together. If we can’t, it goes to the proper Philippine courts or agencies.`],
    },
    {
      id: 'changes',
      title: 'Changes to these terms',
      body: ['The date at the top shows the latest version. If a change matters, we’ll tell account holders by email or in okayd at least 14 days before it starts, unless the law needs it sooner. If you don’t agree, you can stop using okayd and ask us to delete your account.'],
    },
  ],
}
