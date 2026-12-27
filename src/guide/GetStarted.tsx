import { IconCheck, IconChevronRight, IconPlus, IconWallet, type Icon } from '@tabler/icons-react'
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
    <div className="grid grid-cols-1 gap-8">
      <section className="grid grid-cols-1 gap-3">
        <h2 className="text-base font-semibold">How it works</h2>
        <Guide />
      </section>
      <section className="grid grid-cols-1 gap-3">
        <h2 className="text-base font-semibold">Get started</h2>
        <ul className="divide-y overflow-hidden card">
          <Task to="/settings" icon={IconWallet} done={payable} title="Add how clients pay you" text={payable ? 'Done. You can change it in Settings.' : 'Your GCash, Maya or bank details. Clients see them only after they approve.'} />
          <Task to="/projects/new" icon={IconPlus} title="Start your first project" text="Add the client, price and brief. You’ll get a private link to send them." />
        </ul>
      </section>
    </div>
  )
}

function Task({ to, icon, done, title, text }: { to: string; icon: Icon; done?: boolean; title: string; text: string }) {
  const Glyph = done ? IconCheck : icon
  return (
    <li>
      <Link to={to} className="flex min-h-20 items-center gap-4 px-4 py-3 transition-colors focus-visible:-outline-offset-2 active:bg-fill desktop:hover:bg-canvas">
        <span className={cx('grid size-11 shrink-0 place-items-center rounded-full', done ? 'bg-paid-fill text-paid' : 'bg-fill')}>
          <Glyph size={20} stroke={1.75} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{title}</span>
          <span className="block text-pretty text-muted">{text}</span>
        </span>
        <IconChevronRight size={18} stroke={1.75} aria-hidden="true" className="shrink-0 text-muted" />
      </Link>
    </li>
  )
}
