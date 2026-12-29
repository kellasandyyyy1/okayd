import { IconAlertTriangle, IconReceipt } from '@tabler/icons-react'
import { useState } from 'react'
import { Button } from '../../components/Button'
import { CopyButton } from '../../components/CopyButton'
import { FileInput } from '../../components/FileInput'
import { Input } from '../../components/Input'
import { ReceiptViewer } from '../../components/ReceiptViewer'
import { Sheet } from '../../components/Sheet'
import { getReceipt, submitPayment } from '../../lib/clientApi'
import { cx } from '../../lib/cx'
import { MAX_RECEIPT_BYTES, RECEIPT_TYPES } from '../../lib/files'
import { UploadError, UploadFooter, UploadIntro } from '../../components/UploadFooter'
import { formatDate } from '../../lib/dates'
import { formatPeso } from '../../lib/money'
import type { ClientProject, PaymentMethod } from '../../lib/types'
import { useUpload } from '../../lib/upload'
import { useDraft } from '../../lib/useDraft'

export function PaySection({ project }: { project: ClientProject }) {
  const to = project.pay_to!
  const none = !to.gcash_number && !to.maya_number && !to.bank_account_number && !to.qr_url
  return (
    <section className="grid gap-4 card p-4 tablet:p-6">
      <h2 className="text-base font-semibold">Where to pay</h2>
      <Price project={project} copy />
      {none ? (
        <p className="text-pretty text-muted">{project.editor_name || 'Your editor'} hasn’t added payment details yet. Ask them how to pay.</p>
      ) : (
        <div className="flex flex-wrap items-start gap-6 border-t pt-4">
          <dl className="grid min-w-0 flex-[1_1_240px] gap-3">
            {to.account_name && <Detail term="Account name" value={to.account_name} />}
            {to.gcash_number && <Detail term="GCash" value={to.gcash_number} />}
            {to.maya_number && <Detail term="Maya" value={to.maya_number} />}
            {to.bank_account_number && <Detail term={to.bank_name ?? 'Bank'} value={to.bank_account_number} />}
          </dl>
          {to.qr_url && <img src={to.qr_url} alt="Payment QR code" className="size-48 rounded-control border bg-surface object-contain" />}
        </div>
      )}
    </section>
  )
}

function Price({ project, copy }: { project: ClientProject; copy?: boolean }) {
  return (
    <dl className="grid gap-2 tabular-nums">
      {project.addons > 0 && (
        <>
          <Line term="Project">{formatPeso(project.amount)}</Line>
          <Line term="Extra rounds">{formatPeso(project.addons)}</Line>
        </>
      )}
      <div className="flex items-center justify-between gap-4 text-base font-semibold">
        <dt>Total</dt>
        <dd className="flex items-center gap-2">
          {formatPeso(project.total)}
          {/* Just the number, the way payment apps take it. */}
          {copy && <CopyButton label="total" value={project.total.toFixed(2)} />}
        </dd>
      </div>
    </dl>
  )
}

function Line({ term, children }: { term: string; children: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{term}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function Detail({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <dt className="text-xs text-muted">{term}</dt>
        <dd className="text-base font-medium break-words tabular-nums">{value}</dd>
      </div>
      <CopyButton label={term} value={value} />
    </div>
  )
}

const methods: { id: PaymentMethod; label: string }[] = [
  { id: 'gcash', label: 'GCash' },
  { id: 'maya', label: 'Maya' },
  { id: 'bank', label: 'Bank' },
]

/** What they paid, once it's confirmed. */
export function PaidSection({ token, project }: { token: string; project: ClientProject }) {
  const [viewing, setViewing] = useState(false)
  const payment = project.payment!
  return (
    <section className="grid gap-4 card p-4 tablet:p-6">
      <h2 className="text-base font-semibold">Your payment</h2>
      <dl className="grid grid-cols-2 gap-4 tablet:grid-cols-4 [&_dd]:font-medium [&_dd]:break-words [&_dd]:tabular-nums [&_dt]:text-xs [&_dt]:text-muted [&>div]:min-w-0">
        <div>
          <dt>Amount</dt>
          <dd>{formatPeso(project.total)}</dd>
        </div>
        <div>
          <dt>Paid with</dt>
          <dd>{methods.find(({ id }) => id === payment.method)?.label}</dd>
        </div>
        <div>
          <dt>Reference number</dt>
          <dd>{payment.reference}</dd>
        </div>
        <div>
          <dt>Sent on</dt>
          <dd>{formatDate(payment.submitted_at)}</dd>
        </div>
      </dl>
      <Button icon={IconReceipt} onClick={() => setViewing(true)} className="justify-self-start">
        View receipt
      </Button>
      <ReceiptViewer open={viewing} onClose={() => setViewing(false)} amount={project.total} reference={payment.reference} load={() => getReceipt(token)} />
    </section>
  )
}

export function ReceiptSheet({ token, project, open, onClose, onDone }: { token: string; project: ClientProject; open: boolean; onClose: () => void; onDone: () => Promise<void> }) {
  const upload = useUpload()
  const { busy } = upload
  // Payment details are forgotten with the tab.
  const draft = useDraft(`receipt:${project.live}`, { method: 'gcash' as PaymentMethod, reference: '' }, { private: true })
  const { method, reference } = draft.value
  const [receipt, setReceipt] = useState<File | null>(null)
  const [tried, setTried] = useState(false)
  const [left, setLeft] = useState(false)
  const [sentBefore, setSentBefore] = useState(false)
  const badReference = reference.replace(/[^A-Za-z0-9]/g, '').length < 4

  async function send() {
    setTried(true)
    if (badReference || !receipt) return
    const worked = await upload.start(async (options) => {
      try {
        await submitPayment(token, method, reference.trim(), receipt, sentBefore, options)
      } catch (error) {
        if ((error as { code?: string }).code !== 'payment_sent_before') throw error
        setSentBefore(true)
        return
      }
      draft.settle({ method: 'gcash', reference: '' })
      await onDone()
      onClose()
    })
    if (!worked) await onDone() // something may have changed

  }

  return (
    <Sheet
      open={open}
      onClose={() => {
        if (busy) return
        upload.reset()
        onClose()
      }}
      title="Send your receipt"
      footer={
        <div className="grid gap-3">
          <UploadError>{upload.error}</UploadError>
          <UploadFooter upload={upload} label={sentBefore ? 'Send anyway' : 'Send receipt'} onSubmit={send} />
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-6">
        <UploadIntro upload={upload}>
          For your payment of <strong className="font-semibold tabular-nums">{formatPeso(project.total)}</strong> to {project.editor_name || 'your editor'}.
        </UploadIntro>
        <fieldset className="grid gap-2">
          <legend className="mb-2 font-medium">Paid with</legend>
          <div className="grid grid-cols-3 gap-2">
            {methods.map(({ id, label }) => (
              <label
                key={id}
                className={cx(
                  'relative grid h-11 cursor-pointer place-items-center rounded-[0.875rem] font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink',
                  method === id ? 'bg-ink text-on-ink' : 'bg-field',
                )}
              >
                <input type="radio" name="method" value={id} checked={method === id} onChange={() => draft.setValue({ method: id, reference })} className="absolute inset-0 cursor-pointer appearance-none opacity-0" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <Input
          label="Reference number"
          autoComplete="off"
          autoCapitalize="characters"
          maxLength={64}
          hint="It’s on your payment receipt."
          value={reference}
          onChange={(event) => {
            draft.setValue({ method, reference: event.target.value })
            setSentBefore(false)
          }}
          onBlur={() => setLeft(reference !== '')}
          error={(tried || left) && badReference ? 'Enter at least 4 letters or numbers from your receipt.' : undefined}
        />
        <FileInput
          label="Receipt"
          hint="A screenshot or PDF, up to 5 MB. Your editor will see it, so cover your balance first."
          types={RECEIPT_TYPES}
          maxBytes={MAX_RECEIPT_BYTES}
          file={receipt}
          onChange={(file) => {
            setReceipt(file)
            setSentBefore(false)
          }}
          disabled={busy}
          error={tried && !receipt ? 'Add a photo or screenshot of your receipt.' : undefined}
        />
        {/* Always here, so screen readers announce the warning when it appears. */}
        <div role="alert" className="-mt-2">
          {sentBefore && (
            <p className="flex gap-2 rounded-control bg-waiting-fill px-3 py-2 text-pretty text-waiting">
              <IconAlertTriangle size={20} stroke={1.75} aria-hidden="true" className="shrink-0" />
              This reference number or receipt was already sent. Check that you picked the right one. If it’s correct, you can send it anyway.
            </p>
          )}
        </div>
      </div>
    </Sheet>
  )
}
