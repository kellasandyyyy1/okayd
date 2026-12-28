import { motion } from 'motion/react'
import { type FormEvent, type ReactNode, type Ref } from 'react'
import { Link, useLocation } from 'react-router'
import { Kay, type KayState } from '../../components/Kay'
import { Logo } from '../../components/Logo'
import { LegalLinks } from '../../legal/LegalLinks'
import { useSecret } from '../../lib/useSecret'
import { useGlide } from '../../shell/glide'
import { ThemeButton } from '../../shell/ThemeButton'
import { useSideBySide } from '../../lib/viewport'
import { AuthStory } from './AuthStory'

type Props = { form: Ref<HTMLFormElement>; title: string; intro?: ReactNode; kay?: KayState; onSubmit: () => void; children: ReactNode; footer?: ReactNode }

/** One column on phone and portrait tablets; a sample project plays beside the form when there's width. */
export function AuthLayout({ form, title, intro, kay = 'idle', onSubmit, children, footer }: Props) {
  const { pathname } = useLocation()
  const glide = useGlide('auth', pathname, pathname === '/signin' ? 0 : 1)
  const story = useSideBySide() // left out elsewhere, so it doesn't play unseen
  const { secret, stop, watch } = useSecret()
  return (
    <div className="visible-area grid grid-cols-1 overflow-y-auto tablet:landscape:grid-cols-2">
      {story && (
        <aside aria-label="How okayd works" className="sticky top-0 h-[var(--visible-height,100dvh)] min-h-[27.5rem] min-w-0 self-start p-3 pr-0">
          <AuthStory />
        </aside>
      )}
      <main className="px-edge flex min-w-0 flex-col overflow-x-clip pt-[env(safe-area-inset-top)] pb-8">
        <div className="flex h-14 shrink-0 items-center justify-between tablet:landscape:justify-end">
          <Logo className="tablet:landscape:hidden" />
          <div className="-mr-2">
            <ThemeButton />
          </div>
        </div>
        <motion.form
          style={glide}
          ref={form}
          noValidate
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            stop()
            onSubmit()
          }}
          {...watch}
          className="mx-auto grid w-full max-w-[25rem] steady-notes gap-4 pt-6 tablet:my-auto tablet:pt-0"
        >
          <Kay state={secret ? 'private' : kay} />
          <div className="grid gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {intro && <p className="text-pretty text-muted">{intro}</p>}
          </div>
          {children}
          {footer && <div className="text-muted [&_a]:inline-flex [&_a]:h-11 [&_a]:min-w-11 [&_a]:items-center [&_a]:font-medium [&_a]:text-ink [&_a]:underline [&_a]:underline-offset-4">{footer}</div>}
        </motion.form>
        <div className="mx-auto flex w-full max-w-[25rem] flex-wrap gap-x-5 pt-6">
          <Link to="/how-it-works" className="inline-flex h-11 items-center text-xs font-medium text-muted underline underline-offset-4 transition-colors desktop:hover:text-ink">
            How it works
          </Link>
          <LegalLinks />
        </div>
      </main>
    </div>
  )
}

export function FormError({ children }: { children?: string }) {
  return (
    <p role="alert" className="min-h-[1.3125rem] text-issue">
      {children}
    </p>
  )
}
