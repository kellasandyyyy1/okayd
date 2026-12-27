import { useNavigate } from 'react-router'
import { Badge } from '../components/Badge'
import { DataList, type Column } from '../components/DataList'
import { EmptyState } from '../components/EmptyState'
import { LoadError } from '../components/LoadError'
import { DataListSkeleton } from '../components/Skeleton'
import { listProjects } from '../lib/api'
import { isUnpaid, statusOf } from '../lib/flow'
import { formatPeso } from '../lib/money'
import type { ProjectSummary } from '../lib/types'
import { useQuery } from '../lib/useQuery'
import { useLayout } from '../lib/viewport'
import { AppShell } from '../shell/AppShell'

const columns: Column<ProjectSummary>[] = [
  { header: 'Project', cell: (project) => project.title },
  { header: 'Client', cell: (project) => project.client_name, list: 'meta' },
  { header: 'Status', cell: (project) => <Badge status={statusOf(project).tone}>{statusOf(project).label}</Badge>, list: 'status' },
  { header: 'Amount', cell: (project) => formatPeso(project.total), numeric: true, list: 'value' },
]
const rank = { payment_sent: 0, approved: 1, paid: 2 } as Record<string, number>

export default function Payments() {
  const navigate = useNavigate()
  const phone = useLayout() === 'phone'
  const { data, error, reload } = useQuery('projects', listProjects)
  const rows = data?.filter(({ status }) => isUnpaid(status) || status === 'paid').sort((a, b) => rank[a.status] - rank[b.status])
  return (
    <AppShell title="Payments" kay={error || rows?.length === 0 ? null : 'idle'} intro={phone && !error && rows?.length !== 0 && <p className="text-pretty text-muted">Approved work, and what your clients have paid.</p>}>
      {error ? (
        <LoadError message={error} onRetry={reload} />
      ) : !rows ? (
        <DataListSkeleton />
      ) : rows.length === 0 ? (
        <EmptyState kay="idle" title="No payments yet">
          When a client approves your work, it shows up here until you confirm their payment.
        </EmptyState>
      ) : (
        <DataList label="Payments" rows={rows} columns={columns} rowKey={(project) => project.id} onSelect={(project) => navigate(`/projects/${project.id}`)} />
      )}
    </AppShell>
  )
}
