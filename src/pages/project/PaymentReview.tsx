import { IconDownload, IconReceipt } from '@tabler/icons-react'
import { useState } from 'react'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { PaidCheck } from '../../components/PaidCheck'
import { TextArea } from '../../components/Input'
import { Sheet } from '../../components/Sheet'
import { useToast } from '../../components/toast'
import { fileUrl, rejectPayment } from '../../lib/api'
import { cx } from '../../lib/cx'
import { formatDate } from '../../lib/dates'
import { formatPeso } from '../../lib/money'
import type { Payment, PaymentMatch } from '../../lib/types'
import { useDraft } from '../../lib/useDraft'
import { useTask } from '../../lib/useTask'
import { ReceiptView } from './ReceiptView'

const methods = { gcash: 'GCash', maya: 'Maya', bank: 'Bank transfer' }
const states = {
  submitted: { tone: 'waiting', label: 'Waiting for you' },
  confirmed: { tone: 'paid', label: 'Confirmed' },
  rejected: { tone: 'issue', label: 'Not received' },
} as const

type Props = { payment: Payment; matches: PaymentMatch[]; /** The client has something to download once it's paid. */ finalReady: boolean; onChanged: () => Promise<void>; onTell: () => void }

export function PaymentReview({ payment, matches, finalReady, onChanged, onTell }: Props) {
  const toast = useToast()
  const receipt = useTask()
  const { busy, run } = useTask()
  const [asking, setAsking] = useState(false)
  const [viewing, setViewing] = useState(false)
  const { value: note, setValue: setNote, settle } = useDraft(`not-received:${payment.id}`, '')
  const [missing, setMissing] = useState(false)
  const state = states[payment.state]
  const waiting = payment.state === 'submitted'
  const paid = payment.state === 'confirmed'

  async function notReceived() {
    if (!note.trim()) return setMissing(true)
    const worked = await run(async () => {
      await rejectPayment(payment.id, note.trim())
      await onChanged()
    })
    if (!worked) return
    setAsking(false)
    settle('')
    setMissing(false)
    toast({ message: 'Your client can see your note and pay again.', action: { label: 'Copy message', onClick: onTell } })
  }

  const download = (
    <Button
      icon={IconDownload}
      loading={receipt.busy}
      onClick={() => receipt.run(async () => location.assign(await fileUrl('receipts', payment.receipt_path, `receipt.${payment.receipt_path.split('.').pop()}`)))}
    >
      Download receipt
    </Button>
  )

  return (
    <section className="grid gap-5 overflow-hidden card p-4 tablet:p-6">
      {paid ? (
        <div className="grid justify-items-center gap-4 py-4 text-center">
          <PaidCheck />
          <div className="grid gap-1">
            <h2 className="text-3xl font-semibold tracking-tight tabular-nums">{formatPeso(payment.amount)}</h2>
            <p className="text-pretty text-muted">{finalReady ? 'Payment confirmed. Your client can download the final file.' : 'Payment confirmed. Upload the final file so your client can download it.'}</p>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">{waiting ? 'Check your GCash or bank app first' : 'Payment'}</h2>
          <Badge status={state.tone}>{state.label}</Badge>
        </div>
      )}
      {waiting && (
        <p className="max-w-[60ch] text-pretty text-muted">
          Look for {formatPeso(payment.amount)} with this reference number. A receipt image can be edited, so it isn’t proof that the money arrived.
        </p>
      )}
      <dl className={cx('grid gap-4 [&_dd]:font-medium [&_dd]:break-words [&_dd]:tabular-nums [&_dt]:text-xs [&_dt]:text-muted', paid ? 'grid-cols-2 border-t pt-5 tablet:grid-cols-3' : 'grid-cols-2 tablet:grid-cols-4')}>
        {!paid && (
          <div>
            <dt>Amount</dt>
            <dd>{formatPeso(payment.amount)}</dd>
          </div>
        )}
        <div>
          <dt>Paid with</dt>
          <dd>{methods[payment.method]}</dd>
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
      {waiting && matches.length > 0 && (
        <div className="grid gap-1 rounded-control bg-waiting-fill px-3 py-2 text-waiting">
          <p className="font-medium">You’ve seen this payment before</p>
          <ul className="grid gap-1">
            {matches.map((match) => (
              <li key={match.id} className="break-words">
                Same {match.reference_key === payment.reference_key ? 'reference number' : 'receipt'} on {match.projects.title}, {formatDate(match.submitted_at)}.{' '}
                {match.state === 'confirmed' ? 'You confirmed that one.' : match.state === 'rejected' ? 'You marked it as not received.' : 'That one is still waiting for you.'}
              </li>
            ))}
          </ul>
        </div>
      )}
      {payment.reject_reason && <p className="break-words">Your note: {payment.reject_reason}</p>}
      <div className="flex flex-wrap gap-3">
        <Button icon={IconReceipt} onClick={() => setViewing(true)}>
          View receipt
        </Button>
        {download}
        {/* "Confirm payment" is the page's main action. */}
        {waiting && <Button onClick={() => setAsking(true)}>Not received</Button>}
      </div>
      <Sheet open={viewing} onClose={() => setViewing(false)} title="Receipt" footer={download}>
        <div className="grid grid-cols-1 gap-4">
          {/* What to compare it with. */}
          <dl className="grid gap-2 [&_dd]:min-w-0 [&_dd]:text-right [&_dd]:font-medium [&_dd]:break-words [&_dd]:tabular-nums [&_dt]:shrink-0 [&_dt]:text-muted [&>div]:flex [&>div]:justify-between [&>div]:gap-4">
            <div>
              <dt>Amount</dt>
              <dd>{formatPeso(payment.amount)}</dd>
            </div>
            <div>
              <dt>Reference number</dt>
              <dd>{payment.reference}</dd>
            </div>
          </dl>
          <ReceiptView path={payment.receipt_path} />
        </div>
      </Sheet>
      <Sheet
        open={asking}
        onClose={() => !busy && setAsking(false)}
        title="Payment not received"
        footer={
          <Button variant="primary" loading={busy} onClick={notReceived} className="w-full tablet:w-auto">
            Send note
          </Button>
        }
      >
        <div className="grid gap-4">
          <p className="text-pretty">The project goes back to waiting for payment. The final file stays locked.</p>
          <TextArea
            label="Note to your client"
            hint="They see this and can send a new receipt."
            placeholder="I can’t find this amount in my account."
            maxLength={500}
            error={missing && !note.trim() ? 'Tell your client what’s missing.' : undefined}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
      </Sheet>
    </section>
  )
}
