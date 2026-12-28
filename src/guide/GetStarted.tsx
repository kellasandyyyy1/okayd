import { IconArrowRight, IconCheck, IconPlus, IconWallet, type Icon } from '@tabler/icons-react'
import { Link } from 'react-router'
import { getProfile } from '../lib/api'
import { cx } from '../lib/cx'
import { useQuery } from '../lib/useQuery'
import { Guide } from './Guide'

/** What a new editor sees until their first project: how it works, then the two things to do. */
export function GetStarted() {
  const { data: profile } = useQuery('profile', getProfile)
  const payable = Boolean(profile?.account_name && (profile.gcash_number || profile.maya_number || profile.bank_account_number))
  return (
    <div className="grid grid-cols-1 gap-10 tablet:gap-12">
      <ul aria-label="Get started" className="grid grid-cols-1 gap-3 tablet:grid-cols-2 tablet:gap-4">
        <Task main to="/projects/new" icon={IconPlus} title="Start your first project" text="Add the client, price and brief. You’ll get a private link to send them." />
        <Task to="/settings/payments" icon={IconWallet} done={payable} title="Add how clients pay you" text={payable ? 'Done. You can change it in Settings.' : 'Your GCash, Maya or bank details. Clients see them only after they approve.'} />
      </ul>
      <section className="grid grid-cols-1 gap-4">
        <h2 className="text-lg font-semibold tracking-tight">How a project goes</h2>
        <Guide />
      </section>
    </div>
  )
}

/** main: the one to do first. */
function Task({ to, icon, main, done, title, text }: { to: string; icon: Icon; main?: boolean; done?: boolean; title: string; text: string }) {
  const Glyph = done ? IconCheck : icon
  return (
    <li className="grid">
      <Link
        to={to}
        className={cx(
          'group flex items-center gap-4 rounded-[1.5rem] p-5 transition-[background-color,box-shadow,scale] duration-300 active:scale-[0.985] tablet:min-h-52 tablet:flex-col tablet:items-start tablet:justify-between tablet:p-6',
          main ? 'bg-ink text-on-ink shadow-primary desktop:hover:bg-ink-hover' : 'bg-surface shadow-button desktop:hover:shadow-float',
        )}
      >
        <span className="contents tablet:flex tablet:w-full tablet:items-start tablet:justify-between">
          <span aria-hidden="true" className={cx('grid size-12 shrink-0 place-items-center rounded-full', done ? 'bg-paid-fill text-paid' : main ? 'bg-on-ink text-ink' : 'bg-fill')}>
            <Glyph size={22} stroke={1.75} />
          </span>
          <IconArrowRight size={20} stroke={1.75} aria-hidden="true" className="shrink-0 transition-transform duration-300 max-tablet:order-last desktop:group-hover:translate-x-1" />
        </span>
        <span className="grid min-w-0 flex-1 gap-1 tablet:flex-none">
          <span className="text-lg leading-6 font-semibold tracking-tight">{title}</span>
          <span className={cx('max-w-[44ch] text-pretty', main ? 'text-on-ink/75' : 'text-muted')}>{text}</span>
        </span>
      </Link>
    </li>
  )
}
