import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { Button } from '../components/Button'
import { ConfirmSheet } from '../components/ConfirmSheet'
import { FormSection } from '../components/FormSection'
import { Input, TextArea } from '../components/Input'
import { LoadError } from '../components/LoadError'
import { Loading } from '../components/Skeleton'
import { getProject, saveProject } from '../lib/api'
import { useSession } from '../lib/session'
import type { Project } from '../lib/types'
import { useDraft } from '../lib/useDraft'
import { useFields } from '../lib/useFields'
import { useQuery } from '../lib/useQuery'
import { useTask } from '../lib/useTask'
import { emailError, parseMoney } from '../lib/validate'
import { AppShell } from '../shell/AppShell'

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
    >
      {loading && <Loading />}
      <form
        ref={form}
        noValidate
        inert={loading}
        className={loading ? 'form-loading' : undefined}
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <FormSection title="Client">
          <Input label="Client name" autoComplete="off" maxLength={120} {...field('client')} />
          <Input kind="email" label="Client email (optional)" autoComplete="off" hint="Nothing is emailed unless you choose to." {...field('email')} />
        </FormSection>
        <FormSection title="Project" hint="The price locks when you send the brief.">
          <Input label="Title" autoComplete="off" maxLength={120} {...field('title')} />
          <div className="grid gap-x-6 gap-y-4 tablet:grid-cols-2">
            <Input kind="money" label="Price" placeholder="0.00" {...field('price')} />
            <Input kind="date" label="Deadline (optional)" {...field('due')} />
          </div>
          <Input kind="number" label="Revision limit" maxLength={2} hint="How many rounds of changes the price covers after the first preview." {...field('revisions')} />
        </FormSection>
        <FormSection title="Brief" hint="Your client approves this before you start.">
          <TextArea label="Goal" rows={3} maxLength={2000} placeholder="What the work is for and who will see it" {...field('goal')} />
          <TextArea label="What you’ll deliver" rows={4} maxLength={2000} placeholder="Length, sizes, formats and number of files" {...field('deliverables')} />
          <TextArea label="References (optional)" rows={2} maxLength={2000} placeholder="Links to examples or brand files" {...field('links')} />
        </FormSection>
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
