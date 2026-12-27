import { IconCalendar, IconChevronRight, IconPlus } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Badge } from '../components/Badge'
import { DataList, type Column } from '../components/DataList'
import { LoadError } from '../components/LoadError'
import { DataListSkeleton, RowsSkeleton, Skeleton } from '../components/Skeleton'
import { GetStarted } from '../guide/GetStarted'
import { useRememberedRows } from '../lib/remembered'
import { listProjects } from '../lib/api'
import { daysUntil, describeDeadline } from '../lib/dates'
import { hasDeadline, isUnpaid, nextAction, statusOf } from '../lib/flow'
import { formatPeso } from '../lib/money'
import type { ProjectSummary } from '../lib/types'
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
      <AppShell {...shell} kay="wave" intro={<p className="text-base text-pretty">Welcome to okayd. Here’s how a project goes, from the brief to getting paid.</p>}>
        <GetStarted />
      </AppShell>
    )
  }

  const waiting = projects?.filter(nextAction).length
  const intro = waiting === undefined ? <Skeleton className="h-6 w-40" /> : <p className="text-base font-medium">{waiting === 0 ? 'Nothing needs you right now.' : waiting === 1 ? 'One project needs you.' : `${waiting} projects need you.`}</p>
  const deadlineList = projects ? <Deadlines projects={deadlines} /> : <div className={deadlineRows ? '-my-2' : ''}><RowsSkeleton rows={deadlineRows} className="h-14" /></div>
  return (
    // On phone the deadlines sit in the page, so nobody has to open a sheet to see one.
    <AppShell {...shell} intro={phone && intro} panel={phone ? undefined : { title: 'Deadlines', icon: IconCalendar, content: deadlineList }}>
      <div className="grid gap-8">
        <Section title="Needs your action">{projects ? <Actions projects={projects} /> : actionRows ? <div className="card *:*:px-4"><RowsSkeleton rows={actionRows} /></div> : <RowsSkeleton rows={0} />}</Section>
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
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function Actions({ projects }: { projects: ProjectSummary[] }) {
  const waiting = projects
    .map((project) => ({ project, action: nextAction(project) }))
    .filter((item) => item.action)
    // Money first, then the nearest deadline.
    .sort(
      (a, b) =>
        Number(b.project.status === 'payment_sent') - Number(a.project.status === 'payment_sent') ||
        (a.project.briefs?.due_date ?? '9999').localeCompare(b.project.briefs?.due_date ?? '9999'),
    )
  if (waiting.length === 0) return <p className="text-muted">You’re all caught up. The rest is with your clients.</p>
  return (
    <ul className="divide-y overflow-hidden card">
      {waiting.map(({ project, action }) => (
        <li key={project.id}>
          <Link
            to={`/projects/${project.id}`}
            className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors focus-visible:-outline-offset-2 active:bg-fill desktop:hover:bg-canvas"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{action}</span>
              <span className="block truncate text-xs text-muted">
                {project.title}, {project.client_name}
              </span>
            </span>
            {project.status === 'payment_sent' && <span className="shrink-0 tabular-nums">{formatPeso(project.total)}</span>}
            <IconChevronRight size={18} stroke={1.75} aria-hidden="true" className="shrink-0 text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

function Unpaid({ projects }: { projects?: ProjectSummary[] }) {
  const owed = (projects ?? []).filter((project) => isUnpaid(project.status))
  // In centavos, so adding many prices can't drift.
  const total = owed.reduce((sum, project) => sum + Math.round(project.total * 100), 0) / 100
  return (
    <section className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-y py-4">
      <h2 className="text-base font-semibold">Unpaid total</h2>
      {projects ? <p className="text-xl font-semibold tabular-nums">{formatPeso(total)}</p> : <Skeleton className="h-7 w-32" />}
      <p className="w-full text-muted">
        {!projects ? <Skeleton className="h-[21px] w-48" /> : owed.length === 0 ? 'No approved work is waiting for payment.' : `From ${owed.length} approved ${owed.length === 1 ? 'project' : 'projects'}`}
      </p>
    </section>
  )
}

function Deadlines({ projects }: { projects: ProjectSummary[] }) {
  if (projects.length === 0) return <p className="text-muted">No upcoming deadlines.</p>
  return (
    <ul className="-my-2 divide-y">
      {projects.map((project) => {
        const date = project.briefs!.due_date!
        const days = daysUntil(date)
        return (
          <li key={project.id}>
            <Link to={`/projects/${project.id}`} className="flex min-h-14 items-center justify-between gap-3 rounded-control py-2">
              <span className="min-w-0">
                <span className="block truncate font-medium">{project.title}</span>
                <span className="block truncate text-xs text-muted">{project.client_name}</span>
              </span>
              <Badge status={days < 0 ? 'issue' : days <= 2 ? 'waiting' : 'neutral'}>{describeDeadline(date)}</Badge>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
