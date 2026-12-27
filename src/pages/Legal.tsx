import { useEffect } from 'react'
import { Link } from 'react-router'
import { Kay } from '../components/Kay'
import { Logo } from '../components/Logo'
import { incomplete, UPDATED } from '../legal/details'
import { privacy, terms, type Section } from '../legal/text'
import { cx } from '../lib/cx'
import { useLayout } from '../lib/viewport'
import { ThemeButton } from '../shell/ThemeButton'

const documents = { privacy, terms }

/**
 * Phone: one column. Tablet: contents in two columns above the text.
 * Desktop: contents stay on the left while the text scrolls.
 */
export default function Legal({ page }: { page: keyof typeof documents }) {
  const { title, intro, short, sections } = documents[page]
  const desktop = useLayout() === 'desktop'
  useEffect(() => {
    document.title = `${title}, okayd`
    return () => {
      document.title = 'okayd'
    }
  }, [title])

  return (
    <div key={page} className="visible-area overflow-y-auto pt-[env(safe-area-inset-top)] scroll-smooth motion-reduce:scroll-auto">
      <header className="px-edge border-b bg-surface">
        <div className="mx-auto flex h-14 max-w-[1040px] items-center justify-between gap-3">
          <Link to="/" aria-label="okayd home" className="flex h-11 items-center rounded-control">
            <Logo />
          </Link>
          <div className="-mr-2">
            <ThemeButton />
          </div>
        </div>
      </header>
      <div className="px-edge mx-auto max-w-[1104px] pt-6 pb-[max(48px,env(safe-area-inset-bottom))] tablet:pt-10 desktop:grid desktop:grid-cols-[240px_minmax(0,680px)] desktop:gap-16">
        {desktop && (
          <div className="sticky top-10 self-start">
            <Pages page={page} />
            <Contents sections={sections} className="mt-6" />
          </div>
        )}
        <main className="min-w-0">
          {!desktop && <Pages page={page} />}
          <div className={cx('flex items-center gap-4', !desktop && 'mt-6')}>
            <Kay />
            <div className="grid min-w-0 gap-1">
              <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
              <p className="text-muted">Updated {UPDATED}</p>
            </div>
          </div>
          {incomplete && (
            <p role="note" className="mt-6 rounded-card bg-waiting-fill p-4 text-pretty text-waiting">
              This page isn’t finished. The owner’s name, contact email or address is still missing.
            </p>
          )}
          <p className="mt-6 text-base text-pretty">{intro}</p>
          <section className="mt-6 card p-4 tablet:p-6">
            <h2 className="text-base font-semibold">The short version</h2>
            <List items={short} />
          </section>
          {!desktop && <Contents sections={sections} className="mt-6 tablet:columns-2 tablet:gap-6" />}
          {sections.map(({ id, title: heading, body, links }) => (
            <section key={id} id={id} className="scroll-mt-6 pt-10">
              <h2 className="text-lg font-semibold tracking-tight">{heading}</h2>
              {body.map((part, index) =>
                typeof part === 'string' ? (
                  <p key={index} className="mt-3 text-base leading-relaxed break-words text-pretty">
                    {part}
                  </p>
                ) : (
                  <List key={index} items={part} />
                ),
              )}
              {links?.map(({ label, href }) => (
                <a key={href} href={href} className="mt-2 mr-5 inline-flex min-h-11 max-w-full items-center font-medium break-all underline underline-offset-4">
                  {label}
                </a>
              ))}
            </section>
          ))}
        </main>
      </div>
    </div>
  )
}

function Pages({ page }: { page: string }) {
  return (
    <nav aria-label="Privacy and terms" className="grid max-w-[400px] grid-cols-2 gap-1 rounded-card bg-fill p-1">
      {[
        { id: 'privacy', label: 'Privacy' },
        { id: 'terms', label: 'Terms' },
      ].map(({ id, label }) => (
        <Link
          key={id}
          to={`/${id}`}
          replace
          aria-current={id === page ? 'page' : undefined}
          className={cx('grid h-11 place-items-center rounded-xl font-medium transition-colors', id === page ? 'bg-tab shadow-tab' : 'text-muted desktop:hover:text-ink')}
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}

function Contents({ sections, className }: { sections: Section[]; className?: string }) {
  return (
    <nav aria-label="On this page" className={className}>
      {sections.map(({ id, title }) => (
        <a key={id} href={`#${id}`} className="flex min-h-11 break-inside-avoid items-center rounded-control font-medium text-muted transition-colors active:text-ink desktop:hover:text-ink">
          {title}
        </a>
      ))}
    </nav>
  )
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="mt-3 grid list-disc gap-2 pl-5 text-base leading-relaxed marker:text-muted">
      {items.map((item) => (
        <li key={item} className="pl-1 break-words text-pretty">
          {item}
        </li>
      ))}
    </ul>
  )
}
