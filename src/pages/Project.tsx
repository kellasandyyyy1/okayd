import {
  IconCopy,
  IconLink,
  IconLinkOff,
  IconMessage,
  IconMessageShare,
  IconPencil,
  IconSend,
  IconShieldCheck,
  IconTag,
  IconTrash,
  IconUpload,
  type Icon,
} from '@tabler/icons-react'
import { useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Badge } from '../components/Badge'
import { BriefCard } from '../components/BriefCard'
import { Button } from '../components/Button'
import { ConfirmSheet } from '../components/ConfirmSheet'
import { EmptyState } from '../components/EmptyState'
import { LoadError } from '../components/LoadError'
import type { Picked } from '../components/preview/MediaStage'
import { Stepper } from '../components/Stepper'
import { useToast } from '../components/toast'
import { confirmPayment, createClientLink, deleteProject, getClientLink, getProject, listPaymentMatches, revokeClientLink, setResolved, setStatus } from '../lib/api'
import { describeDeadline } from '../lib/dates'
import { hasDeadline, openChange, statusOf } from '../lib/flow'
import { formatPeso } from '../lib/money'
import { currentStep, steps } from '../lib/steps'
import type { Comment, PaymentMatch, Project as ProjectData, ProjectStatus, ProjectSummary } from '../lib/types'
import { peek, useQuery } from '../lib/useQuery'
import { useTask } from '../lib/useTask'
import { AppShell, type SheetState } from '../shell/AppShell'
import { EditorComments, ReplyForm } from './project/Comments'
import { FeeSheet } from './project/FeeSheet'
import { MessageSheet } from './project/MessageSheet'
import { PaymentReview } from './project/PaymentReview'
import { ProjectSkeleton } from './project/ProjectSkeleton'
import { UploadSheet, type UploadTarget } from './project/UploadSheet'
import { VersionViewer } from './project/VersionViewer'

const back = { to: '/', label: 'Back to projects' }

async function load(id: string) {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return { project: null, link: null, matches: [] } // mistyped address
  const [project, link] = await Promise.all([getProject(id), getClientLink(id)])
  const waiting = project?.payments.find((payment) => payment.state === 'submitted')
  return { project, link, matches: waiting ? await listPaymentMatches(waiting) : [] }
}

/** Starts over for each project, so nothing open carries over to another one. */
export default function Project() {
  const { id = '' } = useParams()
  return <LoadProject key={id} id={id} />
}

function LoadProject({ id }: { id: string }) {
  const sheet = useState(false)
  const { data, error, reload, mutate } = useQuery(`project:${id}`, () => load(id), { every: 60 })
  const resolve = async (comment: Comment, resolved: boolean) => {
    const resolved_at = resolved ? new Date().toISOString() : null
    mutate((old) => ({ ...old, project: old.project && { ...old.project, comments: old.project.comments.map((item) => (item.id === comment.id ? { ...item, resolved_at } : item)) } }) as typeof old)
    try {
      await setResolved(comment.id, resolved)
    } catch (failure) {
      await reload() // back to how it was
      throw failure
    }
  }
  if (data?.project) return <ProjectPage project={data.project} link={data.link} matches={data.matches} reload={reload} onResolve={resolve} sheet={sheet} />
  if (!data && !error) return <ProjectSkeleton known={peek<ProjectSummary[]>('projects')?.find((project) => project.id === id)} back={back} sheet={sheet} />
  return (
    <AppShell title={data ? 'Project not found' : 'Project'} back={back} kay={null}>
      {error ? (
        <LoadError message={error} onRetry={reload} />
      ) : (
        <EmptyState kay="error" title="This project isn’t here">
          It may have been deleted, or it belongs to another account.
        </EmptyState>
      )}
    </AppShell>
  )
}

type Asking = 'revoke' | 'delete' | 'confirm' | 'recall' | 'fee' | 'message' | null

function ProjectPage({ project, link, matches, reload, onResolve, sheet }: { project: ProjectData; link: string | null; matches: PaymentMatch[]; reload: () => Promise<void>; onResolve: (comment: Comment, resolved: boolean) => Promise<void>; sheet: SheetState }) {
  const navigate = useNavigate()
  const toast = useToast()
  const { busy, run } = useTask()
  const [asking, setAsking] = useState<Asking>(null)
  const [upload, setUpload] = useState<UploadTarget | null>(null)
  const [viewing, setViewing] = useState<string>()
  const [picked, setPicked] = useState<Picked>()

  const { status, briefs: brief, versions } = project
  const shown = versions.find((version) => version.id === viewing) ?? versions[0]
  const approved = versions.find((version) => version.id === project.approved_version_id)
  const payment = project.payments[0]
  const change = openChange(project.change_requests)
  const roundsUsed = project.change_requests.filter((request) => request.included).length
  const commenting = status === 'brief_sent' || status === 'brief_approved' || status === 'in_review'
  const badge = statusOf(project)

  const pick = (id: string) => setPicked({ id, nonce: Date.now() })
  const goTo = (comment: Comment) => {
    if (comment.version_id) setViewing(comment.version_id)
    pick(comment.id)
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      toast({ message: 'Link copied. Send it to your client.' })
    } catch {
      // Some browsers only allow copying straight from a tap.
      toast({ status: 'waiting', message: 'The link is ready. Tap Copy link to copy it.' })
    }
  }

  const copyLink = () => {
    if (link) return void copy(link)
    void run(async () => {
      const url = await createClientLink(project.id)
      await reload()
      await copy(url)
    })
  }

  const tellClient = () => {
    if (link) return setAsking('message')
    void run(async () => {
      await createClientLink(project.id)
      await reload()
      setAsking('message')
    })
  }

  const sendBrief = () =>
    run(async () => {
      await setStatus(project.id, 'brief_sent')
      await createClientLink(project.id)
      await reload()
      setAsking('message')
    })

  /** Runs what the open question asked for, then closes it. */
  const answer = async (task: () => Promise<unknown>, message: string) => {
    const worked = await run(async () => {
      try {
        await task()
      } finally {
        await reload() // after a refusal too, since something has usually changed
      }
    })
    if (!worked) return // the question stays open to try again
    setAsking(null)
    const confirmed = asking === 'confirm'
    toast({ message, status: confirmed ? 'paid' : undefined, action: confirmed ? { label: 'Copy message', onClick: tellClient } : undefined })
  }

  const actions: Record<ProjectStatus, { label: string; icon: Icon; onClick: () => void }> = {
    draft: { label: 'Send brief', icon: IconSend, onClick: sendBrief },
    brief_sent: { label: 'Copy message', icon: IconCopy, onClick: tellClient },
    brief_approved: { label: 'Upload preview', icon: IconUpload, onClick: () => setUpload('version') },
    in_review: { label: 'Upload new version', icon: IconUpload, onClick: () => setUpload('version') },
    approved: { label: 'Copy message', icon: IconCopy, onClick: tellClient },
    payment_sent: { label: 'Confirm payment', icon: IconShieldCheck, onClick: () => setAsking('confirm') },
    paid: { label: 'Copy message', icon: IconCopy, onClick: tellClient },
  }
  let action = actions[status]
  if (change?.state === 'needs_fee') action = { label: 'Set add-on fee', icon: IconTag, onClick: () => setAsking('fee') }
  else if (change?.state === 'fee_offered') action = { label: 'Copy message', icon: IconCopy, onClick: tellClient }
  else if (approved && !approved.final_path && status !== 'payment_sent') action = { label: 'Upload final file', icon: IconUpload, onClick: () => setUpload(approved) }

  // The states that mean something here. Any other step is Kay at rest.
  const refused = payment?.state === 'rejected'
  const kay = change && change.state !== 'fee_offered' ? 'attention' : status === 'approved' && !refused ? 'celebrate' : status === 'payment_sent' ? 'waiting' : status === 'paid' ? 'unlocked' : 'idle'

  return (
    <AppShell
      title={project.title}
      back={back}
      kay={kay}
      intro={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Badge status={badge.tone}>{badge.label}</Badge>
          <span className="text-muted">{project.client_name}</span>
          <span className="font-medium tabular-nums">{formatPeso(project.total)}</span>
          {brief?.due_date && hasDeadline(status) && <span className="text-muted">{describeDeadline(brief.due_date)}</span>}
        </div>
      }
      action={{ ...action, loading: busy && !asking }}
      panel={
        status === 'draft'
          ? undefined
          : {
              title: 'Comments',
              icon: IconMessage,
              sheet,
              content: (close) => (
                <EditorComments
                  project={project}
                  picked={picked?.id}
                  onResolve={onResolve}
                  onPick={(comment) => {
                    goTo(comment)
                    close()
                  }}
                />
              ),
              footer: commenting && <ReplyForm project={project} version={shown} onChanged={reload} />,
            }
      }
    >
      <div className="grid grid-cols-1 gap-8">
        <Stepper label="Project progress" steps={steps} current={currentStep[status]} />

        {change && (
          <section className="grid gap-3 card p-4 tablet:p-6">
            <h2 className="text-base font-semibold">
              {change.state === 'needs_fee' ? 'Your client wants an extra round' : change.state === 'fee_offered' ? 'Waiting for your client to accept the fee' : 'Your client asked for changes'}
            </h2>
            <p className="max-w-[60ch] text-pretty text-muted">
              {change.state === 'needs_fee'
                ? 'They’ve used every round in the price. Set a fee, or do this one for free.'
                : change.state === 'fee_offered'
                  ? `You asked for ${formatPeso(change.fee!)}. You can upload the next version once they accept.`
                  : `Their comments say what to change. Upload a new version when it’s ready.${change.fee ? ` They accepted a ${formatPeso(change.fee)} add-on fee.` : ''}`}
            </p>
            {change.state === 'fee_offered' && (
              <Button onClick={() => setAsking('fee')} className="justify-self-start">
                Change fee
              </Button>
            )}
          </section>
        )}

        {payment && <PaymentReview payment={payment} matches={matches} onChanged={reload} onTell={tellClient} />}

        {versions.length > 0 && shown && (
          <Section
            title="Versions"
            aside={
              brief && (
                <Badge>
                  {roundsUsed} of {brief.revisions_included} rounds used
                </Badge>
              )
            }
          >
            <VersionViewer versions={versions} comments={project.comments} picked={picked} onPick={pick} approved={project.approved_version_id} shown={shown} onShow={setViewing} onAddFinal={setUpload} />
          </Section>
        )}

        {brief && (
          <Section
            title="Brief"
            aside={
              status === 'draft' ? (
                <Button icon={IconPencil} onClick={() => navigate(`/projects/${project.id}/edit`)}>
                  Edit
                </Button>
              ) : (
                status === 'brief_sent' && <Button onClick={() => setAsking('recall')}>Take back to edit</Button>
              )
            }
          >
            <BriefCard viewer="editor" brief={brief} amount={project.amount} addons={project.addons} total={project.total} />
          </Section>
        )}

        <Section title="Client link">
          {status === 'draft' ? (
            <p className="text-muted">Sending the brief makes a private link for your client.</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 card p-4 tablet:p-5">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-fill">
                  {link ? <IconLink size={24} stroke={1.75} /> : <IconLinkOff size={24} stroke={1.75} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-base font-semibold">{link ? 'Private link' : 'No working link'}</p>
                  {link ? <p className="truncate text-muted select-all">{link}</p> : <p className="text-pretty text-muted">Copying one makes a new link.</p>}
                </div>
              </div>
              {/* Full width only on phones, for the thumb. */}
              <div className="flex flex-wrap gap-3 *:flex-auto tablet:*:flex-none">
                <Button icon={IconMessageShare} disabled={busy} onClick={tellClient}>
                  Copy message
                </Button>
                <Button icon={IconCopy} disabled={busy} onClick={copyLink}>
                  Copy link
                </Button>
                {link && (
                  <Button variant="ghost" onClick={() => setAsking('revoke')} className="tablet:ml-auto">
                    Revoke link
                  </Button>
                )}
              </div>
            </div>
          )}
        </Section>

        <Section title="Delete project">
          <p className="max-w-[60ch] text-pretty text-muted">
            {status === 'payment_sent' ? 'Confirm the payment or mark it as not received before deleting this project.' : 'Removes the project, its comments, payment records and every file.'}
          </p>
          <Button icon={IconTrash} disabled={status === 'payment_sent'} onClick={() => setAsking('delete')} className="justify-self-start">
            Delete project
          </Button>
        </Section>
      </div>

      <UploadSheet
        project={project}
        target={upload}
        onClose={() => setUpload(null)}
        onDone={() => {
          if (upload === 'version') setViewing(undefined) // back to the newest
          return reload()
        }}
        onTell={tellClient}
      />

      <FeeSheet project={project} request={change} open={asking === 'fee'} onClose={() => setAsking(null)} onDone={reload} onTell={tellClient} />
      <MessageSheet project={project} link={link} open={asking === 'message'} onClose={() => setAsking(null)} onChanged={reload} />

      <ConfirmSheet
        open={asking === 'confirm'}
        onClose={() => setAsking(null)}
        title="Confirm payment"
        confirmLabel="Confirm and unlock"
        busy={busy}
        onConfirm={() => payment && answer(() => confirmPayment(payment.id), 'Payment confirmed. Files unlocked.')}
      >
        <p>
          <strong className="font-semibold">Check your GCash or bank app first.</strong> Confirm only if you can see{' '}
          <span className="tabular-nums">{formatPeso(project.total)}</span> with reference number {payment?.reference}.
        </p>
        {matches.length > 0 && <p className="text-waiting">This reference number or receipt was used before. Make sure it’s a new payment.</p>}
        <p>Your client can download the final file right after this, and you can’t undo it.</p>
        {approved && !approved.final_path && <p className="text-waiting">You haven’t uploaded the final file yet, so there’s nothing for them to download.</p>}
      </ConfirmSheet>
      <ConfirmSheet
        open={asking === 'recall'}
        onClose={() => setAsking(null)}
        title="Take back the brief"
        confirmLabel="Take back"
        busy={busy}
        onConfirm={() => answer(() => setStatus(project.id, 'draft'), 'The brief is a draft again.')}
      >
        <p>Your client won’t be able to open the project until you send the brief again. The link stays the same.</p>
      </ConfirmSheet>
      <ConfirmSheet
        open={asking === 'revoke'}
        onClose={() => setAsking(null)}
        title="Revoke link"
        confirmLabel="Revoke link"
        busy={busy}
        onConfirm={() => answer(() => revokeClientLink(project.id), 'Link revoked. It no longer works.')}
      >
        <p>Anyone with the current link loses access right away. You can copy a new link afterward.</p>
      </ConfirmSheet>
      <ConfirmSheet
        open={asking === 'delete'}
        onClose={() => setAsking(null)}
        title="Delete project"
        confirmLabel="Delete for good"
        busy={busy}
        onConfirm={async () => {
          if (!(await run(() => deleteProject(project.id)))) return
          setAsking(null)
          toast({ message: 'Project deleted.' })
          navigate('/', { replace: true })
        }}
      >
        <p>
          <strong className="font-semibold">{project.title}</strong> and all its previews, final files, comments and payment records will be deleted. You can’t undo this.
        </p>
        {status !== 'draft' && <p>Your client’s link will stop working{status === 'paid' ? ', and they won’t be able to download the final file again' : ''}.</p>}
      </ConfirmSheet>
    </AppShell>
  )
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-4 border-t pt-6">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}
