import { cx } from '../lib/cx'

/** Opens beside the page, so nothing half-typed is lost. */
export function LegalLinks({ className }: { className?: string }) {
  return (
    <nav aria-label="Privacy and terms" className={cx('flex flex-wrap gap-x-5', className)}>
      {[
        { to: '/privacy', label: 'Privacy Policy' },
        { to: '/terms', label: 'Terms of Service' },
      ].map(({ to, label }) => (
        <a key={to} href={to} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center text-xs font-medium text-muted underline underline-offset-4 transition-colors desktop:hover:text-ink">
          {label}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      ))}
    </nav>
  )
}
