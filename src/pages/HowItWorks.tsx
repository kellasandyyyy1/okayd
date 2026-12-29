import { useEffect } from 'react'
import { Link } from 'react-router'
import { Kay } from '../components/Kay'
import { Logo } from '../components/Logo'
import { answers } from '../guide/answers'
import { Guide } from '../guide/Guide'
import { LegalLinks } from '../legal/LegalLinks'
import { useSession } from '../lib/session'
import { ThemeButton } from '../shell/ThemeButton'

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
