import { IconArrowRight, IconChevronDown, IconHelpCircle, IconLink, IconRoute, IconWallet, type Icon } from '@tabler/icons-react'
import { AnimatePresence, motion, useInView } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Logo } from '../components/Logo'
import { PaidCheck } from '../components/PaidCheck'
import { answers } from '../guide/answers'
import { Guide } from '../guide/Guide'
import { LegalLinks } from '../legal/LegalLinks'
import { cx } from '../lib/cx'
import { useTheme } from '../lib/theme'
import { useLayout } from '../lib/viewport'
import { ThemeButton } from '../shell/ThemeButton'
import { Arrow, Big, Eyes, Letters, LockO, Send, Tag } from './Big'
import { HeroStage } from './HeroStage'
import { APP, primary, SIGN_IN, SIGN_UP, soft, wasSignedIn } from './links'
import clientDark from './shots/client-dark.webp'
import clientLight from './shots/client-light.webp'
import editorDark from './shots/editor-dark.webp'
import editorLight from './shots/editor-light.webp'
import { PayLogo } from './PayLogo'
import { Problem } from './Problem'
import './site.css'
import { UnlockDemo } from './UnlockDemo'

const places: { href: string; label: string; icon: Icon }[] = [
  { href: '#how', label: 'How it works', icon: IconRoute },
  { href: '#clients', label: 'For clients', icon: IconLink },
  { href: '#payments', label: 'Payments', icon: IconWallet },
  { href: '#questions', label: 'Questions', icon: IconHelpCircle },
]

const ways = [
  { way: 'gcash', name: 'GCash' },
  { way: 'maya', name: 'Maya' },
  { way: 'bank', name: 'Bank' },
] as const

const forClients = [
  { title: 'Nothing to install or sign up for', text: 'They open the private link you send and see the project: brief, versions, comments and price.' },
  { title: 'Feedback on the exact spot', text: 'They tap the image or pause the video where something should change. No more “the part near the middle”.' },
  { title: 'Rounds everyone can see', text: 'You set how many rounds of changes the price covers. An extra one can have a fee, which they accept first.' },
]

/** The front page, for people who haven't used okayd yet. */
export default function Landing() {
  const phone = useLayout() === 'phone'
  const [known] = useState(wasSignedIn)
  const start = known ? { href: APP, label: 'Open okayd' } : { href: SIGN_UP, label: 'Start your first project' }
  const page = useRef<HTMLDivElement>(null)
  const first = useRef<HTMLDivElement>(null)
  const last = useRef<HTMLElement>(null)
  const firstSeen = useInView(first, { initial: true })
  const lastSeen = useInView(last)

  useEffect(() => {
    document.title = 'okayd: approved, paid, unlocked'
    return () => {
      document.title = 'okayd'
    }
  }, [])

  return (
    <div ref={page} className="visible-area overflow-x-clip overflow-y-auto scroll-smooth motion-reduce:scroll-auto">
      {/* On a computer the panels reach the screen's edges, and only what's in them stays within 1440px. */}
      <div className="p-2 pt-[max(0.5rem,env(safe-area-inset-top))] tablet:p-3 desktop:p-0">
        <div className="relative overflow-hidden rounded-[1.75rem] bg-surface tablet:rounded-[2.25rem] desktop:rounded-t-none">
          <div aria-hidden="true" className="window-light" />
          <Header known={known} />
          <main className="relative grid justify-items-center px-4 pt-8 pb-10 text-center tablet:px-8 tablet:pt-12 desktop:pt-10 desktop:pb-14">
            <PaidWith />
            <Big as="h1" label="Approved, paid, then unlocked" className="mt-4 text-[min(8.6vw,5.25rem)] leading-[1.2]">
              <span className="whitespace-nowrap">
                <Letters loose>Approved,</Letters>{' '}
                <span className="inline-grid translate-y-[0.13em] px-[0.02em] [&>svg]:size-[0.92em]">
                  <PaidCheck />
                </span>{' '}
                <Letters loose>paid,</Letters>
              </span>
              <br />
              <Letters loose>then</Letters>{' '}
              <span className="whitespace-nowrap">
                <Letters loose>unl</Letters>
                <LockO />
                <Letters loose>cked</Letters>
              </span>
            </Big>
            <p className="mt-5 max-w-[34rem] text-base text-pretty text-muted tablet:text-lg">
              For video editors and graphic designers. Send clients one private link to review, approve and pay. The final file stays locked until you confirm the money arrived.
            </p>
            <div ref={first} className="mt-7 flex w-full flex-col gap-3 tablet:w-auto tablet:flex-row">
              <a href={start.href} className={primary}>
                {start.label}
              </a>
              <a href="#how" className={soft}>
                See how it works
              </a>
            </div>
            <div className="mt-6 w-full desktop:mt-4">
              <HeroStage />
            </div>
          </main>
        </div>
      </div>

      <div className="px-edge mx-auto grid max-w-[76rem] grid-cols-1 gap-24 py-20 tablet:gap-32 tablet:py-28 desktop:gap-40 desktop:py-36">
        <Problem page={page} />

        <Section id="how" label="From the brief to getting paid" title={<><Letters>From the brief to getting</Letters> <Tag>paid</Tag></>} text="Follow one sample project. Each step opens only when the one before it is done.">
          <Guide />
        </Section>

        <Section id="clients" label="Your client only needs the link" title={<><Letters>Your client only needs the</Letters> <Tag link>link</Tag></>} text="It works on any phone, tablet or computer, so nobody gets stuck before they’ve even seen your work.">
          <Shots />
          <dl className="grid gap-x-10 gap-y-7 tablet:grid-cols-3">
            {forClients.map(({ title, text }) => (
              <div key={title} className="grid content-start gap-1.5 border-t pt-4">
                <dt className="text-base font-medium">{title}</dt>
                <dd className="text-pretty text-muted">{text}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <section id="payments" className="grid scroll-mt-6 grid-cols-1 items-center gap-10 tablet:landscape:grid-cols-2 desktop:grid-cols-2 desktop:gap-20">
          <div className="grid gap-5">
            <Heading label="The money goes straight to you">
              <Letters>The money goes</Letters>{' '}
              <span className="whitespace-nowrap">
                <Letters>straight</Letters> <Arrow />
              </span>{' '}
              <Letters>to you</Letters>
            </Heading>
            <ul className="flex flex-wrap gap-x-6 gap-y-3">
              {ways.map(({ way, name }) => (
                <li key={way} className="flex items-center gap-2.5 text-base font-medium">
                  <PayLogo way={way} className="size-11 shadow-button" />
                  {name}
                </li>
              ))}
            </ul>
            <div className="grid max-w-[34rem] gap-4 text-base text-pretty text-muted tablet:text-lg">
              <p>Your client pays your own GCash, Maya or bank account, then uploads the receipt. okayd never holds the money.</p>
              <p>A receipt can be edited, so you check your account first. When you confirm, the final file unlocks for your client.</p>
              <p className="text-ink">Try it: press the button you’d press.</p>
            </div>
          </div>
          <UnlockDemo />
        </section>

        <section id="questions" className="grid scroll-mt-6 grid-cols-1 gap-8 desktop:grid-cols-[26rem_minmax(0,1fr)] desktop:gap-20">
          <Heading label="Good to know">
            <span className="whitespace-nowrap">
              <Letters>G</Letters>
              <Eyes />
              <Letters>d</Letters>
            </span>{' '}
            <Letters>to know</Letters>
          </Heading>
          <div className="border-b">
            {answers.map(({ ask, answer }) => (
              <details key={ask} name="questions" className="question group border-t">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-3 text-base font-medium tablet:text-lg">
                  {ask}
                  <IconChevronDown size={20} stroke={1.75} aria-hidden="true" className="shrink-0 text-muted transition-transform duration-300 group-open:rotate-180" />
                </summary>
                <p className="max-w-[60ch] pb-5 text-base text-pretty text-muted">{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </div>

      <div className="p-2 tablet:p-3 desktop:p-0">
        <section ref={last} className="relative grid justify-items-center gap-6 overflow-hidden rounded-[1.75rem] bg-stage px-6 py-16 text-center text-stage-ink tablet:rounded-[2.25rem] tablet:py-24 desktop:rounded-none">
          <div aria-hidden="true" className="window-light" />
          <Big label="Send your next project with okayd" className="relative max-w-[10.5em] text-[clamp(1.875rem,5.2vw,4rem)] leading-[1.12]">
            <Send /> <Letters>your next project with okayd</Letters>
          </Big>
          <p className="relative max-w-[30rem] text-base text-pretty text-stage-muted tablet:text-lg">Add the client, the price and the brief. You’ll have a private link to send in a few minutes.</p>
          <a href={start.href} className="relative inline-flex h-12 items-center gap-2 rounded-[0.875rem] bg-stage-ink px-5 text-base font-medium text-stage transition-[scale,opacity] focus-visible:outline-stage-ink active:scale-[0.98] desktop:hover:opacity-90">
            {start.label}
            <IconArrowRight size={18} stroke={2} aria-hidden="true" />
          </a>
        </section>
      </div>

      <footer className={cx('px-edge mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-x-8 gap-y-2 pt-4 desktop:px-10 pb-[max(1.5rem,env(safe-area-inset-bottom))]', phone && 'pb-[calc(6rem+env(safe-area-inset-bottom))]')}>
        <Logo />
        <LegalLinks />
      </footer>

      <AnimatePresence>
        {phone && !firstSeen && !lastSeen && (
          <motion.div
            initial={{ y: '110%' }}
            animate={{ y: 0 }}
            exit={{ y: '110%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
            className="px-edge pointer-events-none fixed inset-x-0 bottom-0 bg-linear-to-t from-canvas from-50% to-transparent pt-10 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          >
            <a href={start.href} className={cx(primary, 'pointer-events-auto w-full')}>
              {start.label}
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Header({ known }: { known: boolean }) {
  const quiet = 'inline-flex h-11 items-center rounded-[0.875rem] px-4 font-medium whitespace-nowrap transition-colors'
  return (
    <header className="relative mx-auto flex max-w-[90rem] items-center justify-between gap-3 px-4 py-3 tablet:px-6 tablet:py-5 desktop:grid desktop:grid-cols-[1fr_auto_1fr] desktop:px-10 desktop:py-7">
      <a href="/" aria-label="okayd home" className="flex h-11 items-center self-center justify-self-start rounded-control">
        <Logo />
      </a>
      <nav aria-label="On this page" className="hidden rounded-full bg-raised/80 p-1 shadow-button tablet:flex">
        {places.map(({ href, label, icon: Glyph }) => (
          <a key={href} href={href} className="inline-flex h-11 items-center gap-2 rounded-full px-3 font-medium transition-colors active:bg-fill desktop:px-4 desktop:hover:bg-fill">
            <Glyph size={18} stroke={1.75} aria-hidden="true" className="hidden text-muted desktop:block" />
            {label}
          </a>
        ))}
      </nav>
      <div className="flex items-center gap-2 justify-self-end">
        <ThemeButton />
        {known ? (
          <a href={APP} className={cx(quiet, 'bg-ink text-on-ink shadow-primary active:bg-ink-hover desktop:hover:bg-ink-hover')}>
            Open okayd
          </a>
        ) : (
          <>
            <a href={SIGN_IN} className={cx(quiet, 'bg-fill desktop:hover:bg-line')}>
              Sign in
            </a>
            <a href={SIGN_UP} className={cx(quiet, 'bg-ink text-on-ink shadow-primary active:bg-ink-hover max-desktop:hidden desktop:hover:bg-ink-hover')}>
              Create account
            </a>
          </>
        )}
      </div>
    </header>
  )
}

/** Where other pages would count their reviews. */
function PaidWith() {
  return (
    <div className="flex items-center gap-2 text-left whitespace-nowrap tablet:gap-3">
      <span aria-hidden="true" className="flex -space-x-1.5">
        {ways.map(({ way }) => (
          <PayLogo key={way} way={way} className="size-8 border-2 border-surface tablet:size-10" />
        ))}
      </span>
      <p className="grid leading-tight">
        <span className="text-base font-medium">GCash, Maya or bank</span>
        <span className="text-xs text-muted">Paid straight to you</span>
      </p>
    </div>
  )
}

function Heading({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Big label={label} className="max-w-[10.5em] text-[clamp(1.75rem,4.6vw,3.5rem)] leading-[1.24]">
      {children}
    </Big>
  )
}

function Section({ id, label, title, text, children }: { id: string; label: string; title: ReactNode; text: string; children: ReactNode }) {
  return (
    <section id={id} className="grid scroll-mt-6 grid-cols-1 gap-10 tablet:gap-12">
      <div className="grid gap-x-12 gap-y-4 desktop:grid-cols-[1fr_24rem] desktop:items-end">
        <Heading label={label}>{title}</Heading>
        <p className="max-w-[34rem] text-base text-pretty text-muted tablet:text-lg">{text}</p>
      </div>
      {children}
    </section>
  )
}

/** The real screens, on a sample project. */
function Shots() {
  const dark = useTheme().theme === 'dark'
  return (
    <div className="relative tablet:pb-16">
      <img
        src={dark ? editorDark : editorLight}
        width={1440}
        height={900}
        loading="lazy"
        alt="An editor’s project page: the steps, version 2 of a poster and the client’s comments beside it."
        className="hidden h-auto w-[92%] rounded-[1.25rem] border shadow-float tablet:ml-auto tablet:block"
      />
      <img
        src={dark ? clientDark : clientLight}
        width={390}
        height={844}
        loading="lazy"
        alt="The same project on a client’s phone, with buttons to request changes or approve."
        className="mx-auto h-auto w-[17rem] max-w-full rounded-[2.25rem] border-[6px] border-stage-fill shadow-float tablet:absolute tablet:bottom-0 tablet:left-0 tablet:w-[25%]"
      />
    </div>
  )
}
