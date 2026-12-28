import { useEffect } from 'react'
import { Link } from 'react-router'
import { Kay } from '../components/Kay'
import { Logo } from '../components/Logo'
import { Guide } from '../guide/Guide'
import { LegalLinks } from '../legal/LegalLinks'
import { useSession } from '../lib/session'
import { ThemeButton } from '../shell/ThemeButton'

const answers = [
  { ask: 'Does my client need an account?', answer: 'No. They open the private link you send them. Anyone with the link can open the project, so share it only with your client.' },
  { ask: 'Does the money go through okayd?', answer: 'No. Your client pays you directly and sends the receipt. You check your own account before you confirm.' },
  { ask: 'What if they want more changes?', answer: 'You set how many rounds the price covers. After that, you can set a fee, and they accept or decline it.' },
  { ask: 'What if the payment isn’t there?', answer: 'Mark it as not received and leave a note. The final file stays locked, and they can send a new receipt.' },
  { ask: 'Can they take the preview and skip paying?', answer: 'Images get a watermark when you upload them. For videos and PDFs, add your own before you upload. For a Google Drive link, also turn off downloads in Drive.' },
]

/** Open to everyone, so people can read it before they sign up. */
export default function HowItWorks() {
  const session = useSession()
  useEffect(() => {
    document.title = 'How it works, okayd'
    return () => {
      document.title = 'okayd'
    }
  }, [])
  return (
    <div className="visible-area overflow-y-auto pt-[env(safe-area-inset-top)]">
      <header className="px-edge border-b bg-surface">
        <div className="mx-auto flex h-14 max-w-[60rem] items-center justify-between gap-3">
          <Link to="/" aria-label="okayd home" className="flex h-11 items-center rounded-control">
            <Logo />
          </Link>
          <div className="-mr-2">
            <ThemeButton />
          </div>
        </div>
      </header>
      <main className="px-edge mx-auto grid max-w-[64rem] grid-cols-1 gap-8 pt-6 pb-[max(48px,env(safe-area-inset-bottom))] tablet:gap-10 tablet:pt-10">
        <div className="flex items-center gap-4">
          <Kay state="wave" />
          <div className="grid min-w-0 gap-1">
            <h1 className="text-2xl font-semibold tracking-tight">How okayd works</h1>
            <p className="text-base text-pretty text-muted">One project, from the first brief to getting paid.</p>
          </div>
        </div>
        <Guide />
        <section className="grid grid-cols-1 gap-4">
          <h2 className="text-lg font-semibold tracking-tight">Good to know</h2>
          <dl className="grid gap-x-12 gap-y-6 tablet:grid-cols-2">
            {answers.map(({ ask, answer }) => (
              <div key={ask} className="grid content-start gap-1">
                <dt className="font-medium">{ask}</dt>
                <dd className="text-pretty text-muted">{answer}</dd>
              </div>
            ))}
          </dl>
        </section>
        {session !== undefined && (
          <Link
            to={session ? '/' : '/signup'}
            className="inline-flex h-11 w-full items-center justify-center rounded-control bg-ink px-5 font-medium text-on-ink shadow-primary transition-colors active:bg-ink-hover tablet:w-auto tablet:justify-self-start desktop:hover:bg-ink-hover"
          >
            {session ? 'Go to your projects' : 'Create an account'}
          </Link>
        )}
        <LegalLinks className="border-t pt-2" />
      </main>
    </div>
  )
}
