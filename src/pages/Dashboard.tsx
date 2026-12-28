import { IconArrowRight, IconCalendar, IconChevronDown, IconChevronRight, IconMessage, IconPlus, IconSend, IconShieldCheck, IconTag, IconUpload, type Icon } from '@tabler/icons-react'
import { motion } from 'motion/react'
import { useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Link, useNavigate } from 'react-router'
import { Badge } from '../components/Badge'
import { DataList, type Column } from '../components/DataList'
import { LoadError } from '../components/LoadError'
import { DataListSkeleton, RowsSkeleton, Skeleton } from '../components/Skeleton'
import { GetStarted } from '../guide/GetStarted'
import { useRememberedRows } from '../lib/remembered'
import { listProjects } from '../lib/api'
import { cx } from '../lib/cx'
import { daysUntil, describeDeadline } from '../lib/dates'
import { hasDeadline, isUnpaid, nextAction, openChange, statusOf } from '../lib/flow'
import { formatPeso } from '../lib/money'
import type { ProjectStatus, ProjectSummary } from '../lib/types'
import { useQuery } from '../lib/useQuery'
import { useLayout } from '../lib/viewport'
import { AppShell } from '../shell/AppShell'

const columns: Column<ProjectSummary>[] = [
  { header: 'Project', cell: (project) => project.title },
  { header: 'Client', cell: (project) => project.client_name, list: 'meta' },
  {
    header: 'Status',
    cell: (project) => <Badge status={statusOf(project).tone}>{statusOf(project).label}</Badge>,
    list: 'status',
  },
  { header: 'Price', cell: (project) => formatPeso(project.total), numeric: true, list: 'value' },
]

export default function Dashboard() {
  const navigate = useNavigate()
  const phone = useLayout() === 'phone'
  const { data: projects, error, reload } = useQuery('projects', listProjects)
  const deadlines = (projects ?? [])
    .filter((project) => project.briefs?.due_date && hasDeadline(project.status))
    .sort((a, b) => a.briefs!.due_date!.localeCompare(b.briefs!.due_date!))

  const actionRows = useRememberedRows('actions', projects?.filter(nextAction).length, 2)
  const deadlineRows = useRememberedRows('deadlines', projects && deadlines.length, 2)
  const projectRows = useRememberedRows('projects', projects?.length, 3)

  const shell = {
    title: 'Projects',
    action: { label: 'New project', icon: IconPlus, shortcut: 'n', onClick: () => navigate('/projects/new') },
  }

  if (error) {
    return (
      <AppShell {...shell} kay={null}>
        <LoadError message={error} onRetry={reload} />
      </AppShell>
    )
  }
  if (projects?.length === 0) {
    return (
      <AppShell {...shell} kay="wave" intro={<p className="max-w-[24ch] text-2xl leading-tight font-semibold tracking-tight text-balance tablet:max-w-none">Welcome. Let’s get your first project approved and paid.</p>}>
        <GetStarted />
      </AppShell>
    )
  }

  const waiting = projects?.filter(nextAction).length
  const intro = waiting === undefined ? <Skeleton className="h-7 w-48" /> : <p className="text-xl font-semibold tracking-tight">{waiting === 0 ? 'Nothing needs you right now.' : waiting === 1 ? 'One project needs you.' : `${waiting} projects need you.`}</p>
  const deadlineList = projects ? <Deadlines projects={deadlines} /> : <div className={deadlineRows ? '-my-1' : ''}><RowsSkeleton rows={deadlineRows} plain /></div>
  return (
    // On phone the deadlines sit in the page, so nobody has to open a sheet to see one.
    <AppShell {...shell} intro={phone && intro} panel={phone ? undefined : { title: 'Deadlines', icon: IconCalendar, content: deadlineList }}>
      <div className="grid grid-cols-1 gap-8 tablet:gap-10">
        <Section title="Needs your action">{projects ? <Actions projects={projects} /> : <ActionsSkeleton rows={actionRows} />}</Section>
        <Unpaid projects={projects} />
        {phone && <Section title="Deadlines">{deadlineList}</Section>}
        <Section title="All projects">
          {projects ? (
            <DataList label="All projects" rows={projects} columns={columns} rowKey={(project) => project.id} onSelect={(project) => navigate(`/projects/${project.id}`)} />
          ) : (
            <DataListSkeleton rows={projectRows} />
          )}
        </Section>
      </div>
    </AppShell>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-3">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  )
}

/** The same heights as Actions, for the number of rows there were last time. */
function ActionsSkeleton({ rows }: { rows: number }) {
  if (rows === 0) return <RowsSkeleton rows={0} />
  const rest = rows - 1
  const more = rest > FEW + 1
  return (
    <div className="grid grid-cols-1 gap-3">
      <Skeleton className="h-[6.3rem] rounded-[1.25rem] tablet:h-[5.5rem]" />
      {rest > 0 && (
        <div className="overflow-hidden card">
          <div className="p-1.5 *:*:px-2.5">
            <RowsSkeleton rows={more ? FEW : rest} plain />
          </div>
          {more && <div className="h-12 border-t" />}
        </div>
      )}
    </div>
  )
}

const kinds: Partial<Record<ProjectStatus, Icon>> = {
  draft: IconSend,
  brief_approved: IconUpload,
  approved: IconUpload,
  payment_sent: IconShieldCheck,
  paid: IconUpload,
}

function iconFor(project: ProjectSummary) {
  const change = openChange(project.change_requests)?.state
  return kinds[project.status] ?? (change === 'needs_fee' ? IconTag : change === 'accepted' ? IconUpload : IconMessage)
}

const FEW = 4

/** The one to do first stands out. The rest wait in a short list. */
function Actions({ projects }: { projects: ProjectSummary[] }) {
  const [all, setAll] = useState(false)
  const list = useRef<HTMLUListElement>(null)
  const waiting = projects
    .map((project) => ({ project, action: nextAction(project), icon: iconFor(project) }))
    .filter((item) => item.action)
    // Money first, then the nearest deadline.
    .sort(
      (a, b) =>
        Number(b.project.status === 'payment_sent') - Number(a.project.status === 'payment_sent') ||
        (a.project.briefs?.due_date ?? '9999').localeCompare(b.project.briefs?.due_date ?? '9999'),
    )
  if (waiting.length === 0) return <p className="text-muted">You’re all caught up. The rest is with your clients.</p>
  const [first, ...rest] = waiting
  const due = first.project.briefs?.due_date
  const fact = first.project.status === 'payment_sent' ? formatPeso(first.project.total) : due && hasDeadline(first.project.status) ? describeDeadline(due) : undefined
  // One more row is shorter than a button that shows it.
  const shown = all || rest.length <= FEW + 1 ? rest : rest.slice(0, FEW)
  return (
    <div className="grid grid-cols-1 gap-3">
      <Link
        to={`/projects/${first.project.id}`}
        className="group flex items-center gap-4 rounded-[1.25rem] bg-ink p-4 text-on-ink shadow-primary transition-[background-color,scale] duration-200 active:scale-[0.985] tablet:p-5 desktop:hover:bg-ink-hover"
      >
        <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-on-ink/12">
          <first.icon size={22} stroke={1.75} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg leading-6 font-semibold tracking-tight">{first.action}</span>
          <span className="block truncate text-on-ink/75">
            {first.project.title}, {first.project.client_name}
          </span>
          {fact && <span className="block font-semibold tabular-nums tablet:hidden">{fact}</span>}
        </span>
        {fact && <span className="shrink-0 font-semibold tabular-nums max-tablet:hidden">{fact}</span>}
        <IconArrowRight size={20} stroke={1.75} aria-hidden="true" className="shrink-0 transition-transform duration-200 desktop:group-hover:translate-x-1" />
      </Link>
      {rest.length > 0 && (
        <div className="overflow-hidden card">
          <ul ref={list} className="p-1.5">
            {shown.map(({ project, action, icon: Glyph }, index) => {
              return (
                <motion.li key={project.id} initial={index < FEW ? false : { opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: (index - FEW) * 0.04, ease: [0.22, 1, 0.36, 1] }}>
                  <Link to={`/projects/${project.id}`} className="group flex min-h-16 items-center gap-3 rounded-xl px-2.5 py-2 transition-colors focus-visible:-outline-offset-2 active:bg-fill desktop:hover:bg-canvas">
                    <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-fill">
                      <Glyph size={18} stroke={1.75} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{action}</span>
                      <span className="block truncate text-xs text-muted">
                        {project.title}, {project.client_name}
                      </span>
                    </span>
                    {project.status === 'payment_sent' && <span className="shrink-0 font-medium tabular-nums">{formatPeso(project.total)}</span>}
                    <IconChevronRight size={18} stroke={1.75} aria-hidden="true" className="shrink-0 text-muted transition-transform duration-200 desktop:group-hover:translate-x-0.5" />
                  </Link>
                </motion.li>
              )
            })}
          </ul>
          {shown.length < rest.length && (
            <button
              type="button"
              onClick={() => {
                flushSync(() => setAll(true))
                list.current?.querySelectorAll('a')[FEW]?.focus({ preventScroll: true })
              }}
              className="flex h-12 w-full items-center justify-center gap-1.5 border-t font-medium transition-colors focus-visible:-outline-offset-2 active:bg-fill desktop:hover:bg-canvas"
            >
              Show {rest.length - shown.length} more
              <IconChevronDown size={18} stroke={1.75} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function Unpaid({ projects }: { projects?: ProjectSummary[] }) {
  const owed = (projects ?? []).filter((project) => isUnpaid(project.status))
  // In centavos, so adding many prices can't drift.
  const total = owed.reduce((sum, project) => sum + Math.round(project.total * 100), 0) / 100
  return (
    <section className="grid gap-1">
      <h2 className="text-lg font-semibold tracking-tight">Unpaid total</h2>
      {projects ? <p className="text-3xl font-semibold tracking-tight tabular-nums">{formatPeso(total)}</p> : <Skeleton className="h-9 w-48" />}
      <div className="text-muted">
        {!projects ? <Skeleton className="h-[1.3125rem] w-48" /> : owed.length === 0 ? 'No approved work is waiting for payment.' : `From ${owed.length} approved ${owed.length === 1 ? 'project' : 'projects'}`}
      </div>
    </section>
  )
}

const month = new Intl.DateTimeFormat('en-PH', { month: 'short' })

function Deadlines({ projects }: { projects: ProjectSummary[] }) {
  if (projects.length === 0) return <p className="text-muted">No upcoming deadlines.</p>
  return (
    <ul className="-mx-2 -my-1 grid grid-cols-1">
      {projects.map((project) => {
        const date = project.briefs!.due_date!
        const days = daysUntil(date)
        const [year, at, day] = date.split('-').map(Number)
        return (
          <li key={project.id}>
            <Link to={`/projects/${project.id}`} className="flex min-h-16 items-center gap-3 rounded-xl p-2 transition-colors focus-visible:-outline-offset-2 active:bg-fill desktop:hover:bg-canvas">
              {/* The words beside it say the same. */}
              <span aria-hidden="true" className={cx('grid size-12 shrink-0 content-center justify-items-center rounded-xl', days < 0 ? 'bg-issue-fill text-issue' : days <= 2 ? 'bg-waiting-fill text-waiting' : 'bg-fill')}>
                <span className="text-xs leading-4 font-medium">{month.format(new Date(year, at - 1, day))}</span>
                <span className="text-lg leading-5 font-semibold tabular-nums">{day}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{project.title}</span>
                <span className="block truncate text-xs text-muted">
                  <span className={days < 0 ? 'font-medium text-issue' : days <= 2 ? 'font-medium text-waiting' : undefined}>{describeDeadline(date)}</span>, {project.client_name}
                </span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
