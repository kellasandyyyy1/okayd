import { IconDownload, IconLock, IconMessagePlus } from '@tabler/icons-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { Badge } from '../../components/Badge'
import { BriefCard } from '../../components/BriefCard'
import { Button } from '../../components/Button'
import { ConfirmSheet } from '../../components/ConfirmSheet'
import { EmptyState } from '../../components/EmptyState'
import { TextArea } from '../../components/Input'
import { Kay, type KayState } from '../../components/Kay'
import { LoadError } from '../../components/LoadError'
import { Logo } from '../../components/Logo'
import { CommentList } from '../../components/preview/CommentList'
import { Composer, type Anchor } from '../../components/preview/Composer'
import { DriveLink } from '../../components/preview/DrivePlayer'
import { MediaStage, type Picked } from '../../components/preview/MediaStage'
import { VersionButton, VersionCarousel } from '../../components/preview/VersionCarousel'
import { Sheet } from '../../components/Sheet'
import { Stepper } from '../../components/Stepper'
import { useToast } from '../../components/toast'
import { answerFee, approveBrief, approveVersion, getDownload, previewUrl, requestChanges, sendComment, viewProject } from '../../lib/clientApi'
import { listen } from '../../lib/live'
import { formatPeso } from '../../lib/money'
import { currentStep, steps } from '../../lib/steps'
import type { ClientProject, Comment } from '../../lib/types'
import { useDraft } from '../../lib/useDraft'
import { useQuery } from '../../lib/useQuery'
import { useTask } from '../../lib/useTask'
import { useLayout } from '../../lib/viewport'
import { useSidePanel } from '../../shell/usePanel'
import { ClientSkeleton } from './ClientSkeleton'
import { ClientShell, type ClientTab } from './ClientShell'
import { nextStep } from './nextStep'
import { PaidSection, PaySection, ReceiptSheet } from './PaySection'

const REFRESH_SECONDS = 30

export default function ClientPage() {
  const token = useLocation().hash.slice(1)
  const { data, error, reload } = useQuery(`client:${token}`, () => viewProject(token), { every: REFRESH_SECONDS })

  const live = data?.live
  useEffect(() => (live ? listen(live) : undefined), [live])

  if (data) return <ClientProjectPage key={token} token={token} project={data} reload={reload} />
  if (data === undefined && !error) return <ClientSkeleton />
  return (
    <div className="visible-area px-edge overflow-y-auto">
      <div className="mx-auto grid max-w-[40rem] gap-6 pt-[env(safe-area-inset-top)] pb-8">
        <div className="flex h-14 items-center">
          <Logo />
        </div>
        {data === null ? (
          <EmptyState kay="error" title="This link doesn’t work">
            It may have been replaced, or the brief is being edited. Ask your editor to send you the link again.
          </EmptyState>
        ) : (
          <LoadError message={error!} onRetry={reload} />
        )}
      </div>
    </div>
  )
}

type Asking = 'brief' | 'approve' | 'changes' | 'accept' | 'decline' | 'receipt' | 'comment' | null

function ClientProjectPage({ token, project, reload }: { token: string; project: ClientProject; reload: () => Promise<void> }) {
  const toast = useToast()
  const { busy, run } = useTask()
  const phone = useLayout() === 'phone'
  const desktop = useLayout() === 'desktop'
  const [tab, setTab] = useState<ClientTab>('project')
  const [asking, setAsking] = useState<Asking>(null)
  const [viewing, setViewing] = useState<string>()
  const [picked, setPicked] = useState<Picked>()
  const [anchor, setAnchor] = useState<Anchor>(null)
  const { value: note, setValue: setNote, settle: settleNote } = useDraft(`changes:${project.live}`, '')
  const [noteMissing, setNoteMissing] = useState(false)
  const [unseen, setUnseen] = useState(false)
  // For a moment after they approve. Then it's about paying.
  const [celebrating, setCelebrating] = useState(false)
  useEffect(() => {
    if (!celebrating) return
    const timer = setTimeout(() => setCelebrating(false), 5000)
    return () => clearTimeout(timer)
  }, [celebrating])
  const side = useSidePanel()
  const video = useRef<HTMLVideoElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const top = useRef<HTMLElement>(null)
  const stage = useRef<HTMLElement>(null)

  const { status, versions, comments, change_request: change } = project
  const editor = project.editor_name || 'Your editor'
  const latest = versions[0]
  const shown = versions.find((version) => version.id === viewing) ?? latest
  const step = nextStep(project)
  const reviewing = status === 'in_review'
  const commenting = reviewing || status === 'brief_sent'
  const canRequest = reviewing && !['needs_fee', 'fee_offered', 'accepted'].includes(change?.state ?? '')
  const canApprove = reviewing && change?.state !== 'accepted'
  const saidSomething = comments.some((comment) => comment.version_id === latest?.id && comment.author === 'client' && !comment.resolved_at)
  const isImage = shown?.preview_type.startsWith('image/')
  const isLink = shown?.preview_type === 'link/drive'
  const isVideo = shown?.preview_type.startsWith('video/')

  useEffect(() => {
    document.title = `${project.title}, okayd`
    return () => {
      document.title = 'okayd'
    }
  }, [project.title])

  // Says what the editor just did, when it isn't already in view.
  const seen = useRef({ step: stepKey(project), latest: latest?.id, comments: comments.length })
  const ownAction = useRef(false)
  useEffect(() => {
    const before = seen.current
    const now = { step: stepKey(project), latest: project.versions[0]?.id, comments: project.comments.length }
    seen.current = now
    const own = ownAction.current
    if (now.step !== before.step) {
      ownAction.current = false
      if (own) return
      // A question about the old state no longer makes sense.
      setAsking((open) => (open === 'comment' ? open : null))
      // Someone in the middle of a comment stays on the version they're writing about.
      if (before.latest && now.latest !== before.latest && (anchor || field.current?.value)) setViewing((id) => id ?? before.latest)
      const box = top.current?.getBoundingClientRect()
      const inView = box && box.height > 0 && box.top >= 0 && box.bottom <= window.innerHeight
      const { title, tone } = nextStep(project)
      if (!inView) toast({ message: title, status: tone })
    } else if (now.comments > before.comments) {
      const last = project.comments[now.comments - 1]
      if (last.author === 'editor') {
        toast({ message: `${project.editor_name || 'Your editor'}: ${last.body}` })
        if (phone && tab !== 'comments') setUnseen(true)
      }
    }
  }, [project, anchor, phone, tab, toast])

  // A dialog focuses its close button first; writing is what this one is for.
  useEffect(() => {
    if (asking === 'comment') field.current?.focus()
  }, [asking])

  function show(id: string) {
    if (id === shown?.id) return
    setViewing(id)
    setAnchor(null) // it pointed at the other version
  }

  function pick(comment: Comment) {
    if (comment.version_id) show(comment.version_id)
    setPicked({ id: comment.id, nonce: Date.now() })
    setTab('project')
    if (side.full) void side.setFull(false)
    if (phone) requestAnimationFrame(() => stage.current?.scrollIntoView({ block: 'start' })) // the comment was in another tab
  }

  /** Points the next comment at a place, then gets the text field ready. */
  function startComment(next: Anchor) {
    setAnchor(next)
    if (phone) setAsking('comment')
    else field.current?.focus()
  }

  function attachTime() {
    video.current?.pause()
    startComment({ time: Math.round((video.current?.currentTime ?? 0) * 1000) })
  }

  async function send(body: string) {
    await sendComment(token, {
      version_id: status === 'brief_sent' ? null : shown!.id,
      body,
      ...(anchor && 'time' in anchor && { time_ms: anchor.time }),
      ...(anchor && 'spot' in anchor && { pin_x: anchor.spot.x, pin_y: anchor.spot.y }),
    })
    setAnchor(null)
    await reload()
    setAsking((open) => (open === 'comment' ? null : open))
    toast({ message: 'Comment added.' })
  }

  /** Does it, shows where the project is now, and closes the question. */
  async function decide(task: () => Promise<unknown>) {
    const worked = await run(async () => {
      ownAction.current = true
      try {
        await task()
      } catch (error) {
        ownAction.current = false
        await reload() // a refusal usually means something changed, which closes the question
        throw error
      }
      await reload()
    })
    if (!worked) return false // otherwise it stays open to try again
    setAsking(null)
    setViewing(undefined)
    setAnchor(null)
    setTab('project')
    // The next step has changed: bring it into view. It says what happened, so there's no notice on top.
    top.current?.closest('main')?.scrollTo({ top: 0 })
    return true
  }

  async function sendRequest() {
    if (!saidSomething && !note.trim()) return setNoteMissing(true)
    if (!(await decide(() => requestChanges(token, latest.id, note.trim() || null)))) return
    settleNote('')
    setNoteMissing(false)
  }

  let actions: ReactNode
  if (status === 'brief_sent') {
    actions = (
      <>
        {phone && <Button onClick={() => startComment(null)}>Comment</Button>}
        <Button variant="primary" onClick={() => setAsking('brief')}>
          Approve brief
        </Button>
      </>
    )
  } else if (change?.state === 'fee_offered' && reviewing) {
    actions = (
      <>
        <Button onClick={() => setAsking('decline')}>Decline</Button>
        <Button variant="primary" onClick={() => setAsking('accept')}>
          Accept fee
        </Button>
      </>
    )
  } else if (canApprove) {
    actions = (
      <>
        {canRequest && <Button onClick={() => setAsking('changes')}>Request changes</Button>}
        <Button variant={canRequest ? 'primary' : 'secondary'} onClick={() => setAsking('approve')}>
          {canRequest ? 'Approve' : 'Approve as it is'}
        </Button>
      </>
    )
  } else if (status === 'approved') {
    actions = (
      <Button variant="primary" onClick={() => setAsking('receipt')}>
        Send receipt
      </Button>
    )
  } else if (project.final_ready) {
    actions = (
      <Button variant="primary" icon={IconDownload} loading={busy} onClick={() => run(async () => location.assign((await getDownload(token)).url))}>
        Download
      </Button>
    )
  }

  const composer = commenting && (
    <Composer
      draftKey={`comment:${project.live}`}
      label={status === 'brief_sent' ? 'Comment on the brief' : `Comment on version ${shown?.number}`}
      placeholder={status === 'brief_sent' ? 'Ask a question or suggest a change' : isLink ? 'What should change? Add the time, like 0:14' : 'What should change?'}
      sendLabel="Send comment"
      hint={isImage && reviewing && !phone && !side.full ? `${desktop ? 'Click' : 'Tap'} the image to mark a spot` : undefined}
      anchor={anchor}
      onClearAnchor={() => setAnchor(null)}
      onAttachTime={isVideo && reviewing && !(phone && tab === 'comments') && !side.full ? attachTime : undefined}
      onSend={send}
      field={field}
    />
  )

  const roundsLeft = `${project.rounds_left} of ${project.brief.revisions_included} ${project.brief.revisions_included === 1 ? 'round' : 'rounds'} left`

  return (
    <>
      <ClientShell
        title={project.title}
        subtitle={`By ${editor}, for ${project.client_name}`}
        tab={tab}
        onTab={(next) => {
          setTab(next)
          if (next === 'comments') setUnseen(false)
        }}
        unseen={unseen}
        actions={actions}
        side={side}
        composer={composer}
        rail={
          versions.length > 0 && (
            <div role="group" aria-label="Versions" className="grid gap-1">
              <h2 className="px-3 pb-1 text-xs font-medium text-muted">Versions</h2>
              {versions.map((version) => (
                <VersionButton key={version.id} version={version} shown={version === shown} approved={version.id === project.approved_version_id} onShow={show} className="w-full justify-between" />
              ))}
            </div>
          )
        }
        comments={
          <CommentList
            comments={comments}
            versions={versions}
            me="client"
            other={editor}
            empty={commenting ? 'No comments yet. Yours will show up here.' : 'No comments.'}
            picked={picked?.id}
            onPick={pick}
          />
        }
        brief={<BriefCard viewer="client" brief={project.brief} amount={project.amount} addons={project.addons} total={project.total} />}
        project={
          <div className="grid grid-cols-1 gap-6">
            <section ref={top} aria-live="polite" className="grid gap-2">
              <div className="flex items-center justify-between gap-4">
                <div className="grid min-w-0 gap-2">
                  <div>
                    <Badge status={step.tone}>{step.yours ? 'Your turn' : `Waiting for ${editor}`}</Badge>
                  </div>
                  <h2 className="text-xl leading-snug font-semibold tracking-tight break-words">{step.title}</h2>
                </div>
                <Kay state={celebrating ? 'celebrate' : kayFor(project)} />
              </div>
              <p className="max-w-[68ch] text-pretty break-words text-muted">{step.detail}</p>
            </section>
            <Stepper label="Project progress" steps={steps} current={currentStep[status]} />

            {status === 'approved' && <PaySection project={project} />}
            {status === 'paid' && project.payment && <PaidSection token={token} project={project} />}

            {shown && (
              <section ref={stage} className="grid scroll-mt-4 grid-cols-1 gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold">Version {shown.number}</h2>
                  {reviewing ? (
                    <Badge status={project.rounds_left === 0 ? 'waiting' : 'neutral'}>{project.rounds_left === 0 ? 'No rounds left in the price' : roundsLeft}</Badge>
                  ) : (
                    shown.id === project.approved_version_id && (
                      <span className="flex items-center gap-1 font-medium">
                        <IconLock size={16} stroke={1.75} aria-hidden="true" />
                        Approved and locked
                      </span>
                    )
                  )}
                </div>
                <VersionCarousel versions={versions} shown={shown} approved={project.approved_version_id} onShow={show} buttons={!desktop}>
                  {(version, active) => (
                    <MediaStage
                      number={version.number}
                      type={version.preview_type}
                      loadUrl={() => previewUrl(version.id)}
                      active={active}
                      comments={comments.filter((comment) => comment.version_id === version.id)}
                      picked={picked}
                      onPick={(id) => setPicked({ id, nonce: Date.now() })}
                      draft={anchor && 'spot' in anchor ? anchor.spot : undefined}
                      onPlace={reviewing ? (spot) => startComment({ spot }) : undefined}
                      videoRef={video}
                    />
                  )}
                </VersionCarousel>
                {isLink && shown.preview_url && <DriveLink url={shown.preview_url} />}
                {phone && <PickedComment comment={comments.find((comment) => comment.id === picked?.id && comment.version_id === shown.id)} nameOf={(author) => (author === 'client' ? 'You' : editor)} />}
                {phone && reviewing && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <Button icon={IconMessagePlus} onClick={isVideo ? attachTime : () => startComment(null)}>
                      {isVideo ? 'Comment on this moment' : 'Add comment'}
                    </Button>
                    {isImage && <span className="text-muted">or tap a spot on the image</span>}
                  </div>
                )}
                {shown.note && <p className="max-w-[68ch] break-words whitespace-pre-line">{shown.note}</p>}
              </section>
            )}

            {phone && !shown && (
              <section className="grid gap-4 border-t pt-6">
                <h2 className="text-base font-semibold">Brief</h2>
                <BriefCard viewer="client" brief={project.brief} amount={project.amount} addons={project.addons} total={project.total} />
              </section>
            )}
          </div>
        }
      />

      <Sheet open={asking === 'comment' && phone} onClose={() => setAsking(null)} title="Add a comment">
        {composer}
      </Sheet>

      <ConfirmSheet open={asking === 'brief'} onClose={() => setAsking(null)} title="Approve the brief" confirmLabel="Approve brief" busy={busy} onConfirm={() => decide(() => approveBrief(token))}>
        <p>
          You’re agreeing to the work described, at <strong className="font-semibold tabular-nums">{formatPeso(project.total)}</strong> with {project.brief.revisions_included}{' '}
          {project.brief.revisions_included === 1 ? 'round' : 'rounds'} of changes.
        </p>
        <p>The brief can’t be edited after this. Nothing is charged now.</p>
      </ConfirmSheet>

      <ConfirmSheet open={asking === 'approve'} onClose={() => setAsking(null)} title={`Approve version ${latest?.number}`} confirmLabel="Approve and lock" busy={busy} onConfirm={async () => (await decide(() => approveVersion(token, latest.id))) && setCelebrating(true)}>
        <p>This locks version {latest?.number} as the final one. Comments and changes close, and you can’t undo it.</p>
        {saidSomething && <p>You left comments on this version. They won’t be worked on if you approve it now.</p>}
        <p>
          Next, you’ll pay <strong className="font-semibold tabular-nums">{formatPeso(project.total)}</strong> to {editor}.
        </p>
      </ConfirmSheet>

      <ConfirmSheet open={asking === 'changes'} onClose={() => setAsking(null)} title="Request changes" confirmLabel={project.rounds_left > 0 ? 'Use a round' : 'Ask for a fee'} busy={busy} onConfirm={sendRequest}>
        {project.rounds_left > 0 ? (
          <p>
            This uses one round. You have <strong className="font-semibold">{roundsLeft}</strong>, so add everything you want changed before you send it.
          </p>
        ) : (
          <p>You’ve used every round in the price. {editor} will suggest a fee for this one, and you pay nothing extra unless you accept it.</p>
        )}
        <TextArea
          label={saidSomething ? 'Anything else? (optional)' : 'What should change?'}
          hint={saidSomething ? 'Your comments on this version are included.' : 'You can also close this and comment on the preview.'}
          maxLength={2000}
          value={note}
          error={noteMissing && !note.trim() ? 'Say what to change, or comment on the preview first.' : undefined}
          onChange={(event) => setNote(event.target.value)}
        />
      </ConfirmSheet>

      <ConfirmSheet open={asking === 'accept'} onClose={() => setAsking(null)} title="Accept the add-on fee" confirmLabel="Accept fee" busy={busy} onConfirm={() => decide(() => answerFee(token, true, change!.fee!))}>
        {change?.fee != null && (
          <dl className="grid gap-2 tabular-nums">
            <Row term="Total now">{formatPeso(project.total)}</Row>
            <Row term="Extra round">{formatPeso(change.fee)}</Row>
            <Row term="New total" strong>
              {formatPeso(project.total + change.fee)}
            </Row>
          </dl>
        )}
        <p>You pay everything together after you approve the final version.</p>
      </ConfirmSheet>

      <ConfirmSheet open={asking === 'decline'} onClose={() => setAsking(null)} title="Decline the add-on fee" confirmLabel="Decline fee" busy={busy} onConfirm={() => decide(() => answerFee(token, false, change!.fee!))}>
        <p>The extra round won’t be made. You can still approve the version you have, or ask for changes again.</p>
      </ConfirmSheet>

      <ReceiptSheet token={token} project={project} open={asking === 'receipt'} onClose={() => setAsking(null)} onDone={reload} />
    </>
  )
}

/** Kay at each step, in the client's place. */
function kayFor({ status, change_request: change, final_ready }: ClientProject): KayState {
  if (status === 'brief_sent') return 'wave' // their first visit
  if (status === 'in_review' && change && ['needs_fee', 'fee_offered', 'accepted'].includes(change.state)) return 'attention'
  if (status === 'approved') return 'locked'
  if (status === 'payment_sent') return 'waiting'
  if (status === 'paid') return final_ready ? 'unlocked' : 'waiting'
  return 'idle'
}

/** Changes whenever the client's next step does. */
function stepKey({ status, versions, change_request: change, payment, final_ready }: ClientProject) {
  return [status, versions[0]?.id, change?.state, change?.fee, payment?.state, final_ready].join()
}

/** On phone the comments are in another tab, so a tapped mark shows its words right here. */
function PickedComment({ comment, nameOf }: { comment?: Comment; nameOf: (author: Comment['author']) => string }) {
  if (!comment) return null
  return (
    <motion.p
      key={comment.id}
      initial={{ opacity: 0, y: -8, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 380, damping: 26, opacity: { duration: 0.2 } }}
      className="rounded-[1.125rem] border bg-surface px-3.5 py-2.5 leading-relaxed break-words whitespace-pre-line shadow-[var(--card-shadow)]"
    >
      <span className="block text-xs font-medium text-muted">{nameOf(comment.author)}</span>
      {comment.body}
    </motion.p>
  )
}

function Row({ term, strong, children }: { term: string; strong?: boolean; children: ReactNode }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? 'border-t pt-2 font-semibold' : ''}`}>
      <dt>{term}</dt>
      <dd>{children}</dd>
    </div>
  )
}
