import { IconEye, IconMinus, IconPlus } from '@tabler/icons-react'
import { useState, type ReactNode } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { Button, IconButton } from '../components/Button'
import { ConfirmSheet } from '../components/ConfirmSheet'
import { Input, TextArea } from '../components/Input'
import { LoadError } from '../components/LoadError'
import { Loading } from '../components/Skeleton'
import { getProject, saveProject } from '../lib/api'
import { cx } from '../lib/cx'
import { dateIn } from '../lib/dates'
import { useSession } from '../lib/session'
import type { Project } from '../lib/types'
import { useDraft } from '../lib/useDraft'
import { useFields } from '../lib/useFields'
import { useQuery } from '../lib/useQuery'
import { useTask } from '../lib/useTask'
import { emailError, parseMoney } from '../lib/validate'
import { useLayout } from '../lib/viewport'
import { AppShell } from '../shell/AppShell'
import { BriefPreview } from './project/BriefPreview'

export function NewProject() {
  return <ProjectForm id={null} />
}

export function EditProject() {
  const { id = '' } = useParams()
  const { data, error, reload } = useQuery(`edit:${id}`, () => getProject(id), { fresh: true })
  if (data === null || (data && data.status !== 'draft')) return <Navigate to={`/projects/${id}`} replace />
  if (error) {
    return (
      <AppShell title="Edit project" back={{ to: `/projects/${id}`, label: 'Back to project' }}>
        <LoadError message={error} onRetry={reload} />
      </AppShell>
    )
  }
  // Coming back to the tab reloads data. The key keeps the first copy, so typing isn't lost.
  return <ProjectForm key={data ? 'ready' : 'loading'} id={id} project={data} />
}

type Values = Record<'client' | 'email' | 'title' | 'price' | 'due' | 'revisions' | 'goal' | 'deliverables' | 'links', string>

const toRevisions = (value: string) => (/^\d{1,2}$/.test(value.trim()) && Number(value) <= 50 ? Number(value) : null)

const validate = (values: Values) => ({
  client: values.client.trim() ? undefined : 'Enter your client’s name.',
  email: values.email.trim() ? emailError(values.email) : undefined,
  title: values.title.trim() ? undefined : 'Give the project a title.',
  price: parseMoney(values.price) ? undefined : 'Enter a price in pesos, like 18,500.',
  revisions: toRevisions(values.revisions) === null ? 'Enter a whole number from 0 to 50.' : undefined,
  goal: values.goal.trim() ? undefined : 'Say what the work is for.',
  deliverables: values.deliverables.trim() ? undefined : 'List what you’ll deliver.',
})

/** id without a project: still loading, so the form stands in as its own skeleton. */
function ProjectForm({ id, project }: { id: string | null; project?: Project }) {
  const loading = id !== null && !project
  const navigate = useNavigate()
  const { busy, run } = useTask()
  const [discarding, setDiscarding] = useState(false)
  const user = useSession()?.user.id
  const draft = useDraft<Values>(loading ? 'loading' : `project:${user}:${id ?? 'new'}`, {
    client: project?.client_name ?? '',
    email: project?.client_email ?? '',
    title: project?.title ?? '',
    price: project ? project.amount.toFixed(2) : '',
    due: project?.briefs?.due_date ?? '',
    revisions: String(project?.briefs?.revisions_included ?? 2),
    goal: project?.briefs?.goal ?? '',
    deliverables: project?.briefs?.deliverables ?? '',
    links: project?.briefs?.reference_links ?? '',
  })
  const { value: values } = draft
  const { form, field, check } = useFields(values, draft.setValue, validate)
  const desktop = useLayout() === 'desktop'
  const rounds = toRevisions(values.revisions)
  const setRounds = (next: number) => field('revisions').onChange({ target: { value: String(next) } })

  async function submit() {
    if (!check()) return
    await run(async () => {
      const saved = await saveProject(id, {
        title: values.title.trim(),
        client_name: values.client.trim(),
        client_email: values.email.trim() || null,
        amount: parseMoney(values.price)!,
        goal: values.goal.trim(),
        deliverables: values.deliverables.trim(),
        reference_links: values.links.trim() || null,
        due_date: values.due || null,
        revisions_included: toRevisions(values.revisions)!,
      })
      draft.settle(values)
      navigate(`/projects/${saved}`, { replace: true })
    })
  }

  return (
    <AppShell
      title={id ? 'Edit project' : 'New project'}
      back={id ? { to: `/projects/${id}`, label: 'Back to project' } : { to: '/', label: 'Back to projects' }}
      kay="thinking"
      intro={
        <div className="flex min-h-11 flex-wrap items-center gap-x-4 text-muted">
          <p>{draft.changed ? 'Draft saved on this device.' : 'What you type is saved on this device as you go.'}</p>
          {draft.changed && (
            <Button variant="ghost" disabled={busy} onClick={() => setDiscarding(true)} className="-ml-4">
              Discard draft
            </Button>
          )}
        </div>
      }
      action={{ label: id ? 'Save changes' : 'Create project', loading: busy, disabled: loading, onClick: submit }}
      // Only where there's room beside the form. Elsewhere it would take the place of the fields.
      panel={desktop ? { title: 'What your client sees', icon: IconEye, content: <BriefPreview {...values} amount={parseMoney(values.price)} rounds={rounds} /> } : undefined}
    >
      {loading && <Loading />}
      <form
        ref={form}
        noValidate
        inert={loading}
        className={cx('grid grid-cols-1 desktop:max-w-[48rem] gap-4 tablet:gap-6', loading && 'form-loading')}
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <FormCard title="Client">
          <Input label="Client name" autoComplete="off" maxLength={120} {...field('client')} />
          <Input kind="email" label="Client email (optional)" autoComplete="off" hint="Nothing is emailed unless you choose to." {...field('email')} />
        </FormCard>
        <FormCard title="Project" hint="The price locks when you send the brief.">
          <Input label="Title" autoComplete="off" maxLength={120} {...field('title')} />
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 tablet:grid-cols-2">
            <Input kind="money" label="Price" placeholder="0.00" className="h-14 text-xl font-semibold tracking-tight desktop:text-xl" {...field('price')} />
            <div className="relative">
              <Input kind="number" label="Revision limit" maxLength={2} hint="Rounds of changes the price covers." className="h-14 px-14 text-center text-xl font-semibold tabular-nums desktop:text-xl" {...field('revisions')} />
              {/* Over the ends of the field, which starts under its label. */}
              <div className="pointer-events-none absolute inset-x-1.5 top-7 flex h-14 items-center justify-between *:pointer-events-auto">
                <IconButton icon={IconMinus} label="One round fewer" disabled={busy || rounds === 0} onClick={() => setRounds(Math.max(0, (rounds ?? 1) - 1))} />
                <IconButton icon={IconPlus} label="One round more" disabled={busy || rounds === 50} onClick={() => setRounds(Math.min(50, (rounds ?? -1) + 1))} />
              </div>
            </div>
          </div>
          <div className="grid gap-3">
            <Input kind="date" label="Deadline (optional)" {...field('due')} />
            <div role="group" aria-label="Quick deadlines" className="-mt-5 flex flex-wrap gap-2">
              {quick.map(({ label, days }) => {
                const date = dateIn(days)
                const chosen = values.due === date
                return (
                  <button
                    key={days}
                    type="button"
                    aria-pressed={chosen}
                    onClick={() => field('due').onChange({ target: { value: chosen ? '' : date } })}
                    className={cx('h-11 rounded-full px-4 font-medium transition-[background-color,color,scale] duration-200 active:scale-95', chosen ? 'bg-ink text-on-ink' : 'bg-fill desktop:hover:bg-line')}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>
        </FormCard>
        <FormCard title="Brief" hint="Your client approves this before you start.">
          <TextArea label="Goal" rows={2} className="field-sizing-content min-h-20" maxLength={2000} placeholder="What the work is for and who will see it" {...field('goal')} />
          <TextArea label="What you’ll deliver" rows={3} className="field-sizing-content min-h-28" maxLength={2000} placeholder="Length, sizes, formats and number of files" {...field('deliverables')} />
          <TextArea label="References (optional)" rows={2} className="field-sizing-content min-h-20" maxLength={2000} placeholder="Links to examples or brand files" {...field('links')} />
        </FormCard>
        {/* Lets Enter submit from any field; the visible button is in the shell. */}
        <button type="submit" hidden />
      </form>
      <ConfirmSheet
        open={discarding}
        onClose={() => setDiscarding(false)}
        title="Discard draft"
        confirmLabel="Discard draft"
        busy={false}
        onConfirm={() => {
          draft.discard()
          setDiscarding(false)
        }}
      >
        <p>{id ? 'Your changes go away and the saved project stays as it is.' : 'Everything you typed here goes away.'} You can’t undo this.</p>
      </ConfirmSheet>
    </AppShell>
  )
}

const quick = [
  { label: '3 days', days: 3 },
  { label: '1 week', days: 7 },
  { label: '2 weeks', days: 14 },
]

function FormCard({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-5 rounded-[1.5rem] card p-4 tablet:p-6">
      <div className="grid gap-1">
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        {hint && <p className="text-pretty text-muted">{hint}</p>}
      </div>
      <div className="steady-notes grid grid-cols-1 content-start gap-3">{children}</div>
    </section>
  )
}
