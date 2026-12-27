import { useState } from 'react'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { Sheet } from '../../components/Sheet'
import { useToast } from '../../components/toast'
import { setFee } from '../../lib/api'
import { formatPeso } from '../../lib/money'
import type { ChangeRequest, Project } from '../../lib/types'
import { useTask } from '../../lib/useTask'
import { parseMoney } from '../../lib/validate'

type Props = { project: Project; request?: ChangeRequest; open: boolean; onClose: () => void; onDone: () => Promise<void>; onTell: () => void }

export function FeeSheet({ project, request, open, onClose, onDone, onTell }: Props) {
  const toast = useToast()
  const { busy, run } = useTask()
  const [value, setValue] = useState('')
  const [invalid, setInvalid] = useState(false)
  const fee = parseMoney(value)

  async function save(amount: number | null) {
    if (amount === null || !request) return setInvalid(true)
    const worked = await run(async () => {
      await setFee(request.id, amount)
      await onDone()
    })
    if (!worked) return
    toast({ message: amount > 0 ? 'Fee sent. Your client can accept it from their link.' : 'Extra round added for free.', action: amount > 0 ? { label: 'Copy message', onClick: onTell } : undefined })
    setValue('')
    setInvalid(false)
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={() => !busy && onClose()}
      title="Fee for the extra round"
      footer={
        <div className="flex gap-3">
          <Button variant="primary" loading={busy} onClick={() => save(fee)} className="flex-auto tablet:flex-none">
            Send fee
          </Button>
          {request?.state === 'needs_fee' && (
            <Button disabled={busy} onClick={() => save(0)} className="flex-auto tablet:flex-none">
              Do it for free
            </Button>
          )}
        </div>
      }
    >
      <div className="grid gap-6">
        <p className="text-pretty">Your client used every round in the price. Work on this one starts after they accept your fee.</p>
        <Input
          kind="money"
          label="Add-on fee"
          placeholder="0.00"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onBlur={() => value && setInvalid(true)}
          error={invalid && !fee ? 'Enter a fee in pesos, like 1,500.' : undefined}
          hint={request?.state === 'fee_offered' ? `Replaces the ${formatPeso(request.fee!)} you sent.` : undefined}
        />
        <dl className="grid gap-2 border-t pt-4 tabular-nums">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Total now</dt>
            <dd>{formatPeso(project.total)}</dd>
          </div>
          <div className="flex justify-between gap-4 font-medium">
            <dt>Total if they accept</dt>
            <dd>{formatPeso(project.total + (fee ?? 0))}</dd>
          </div>
        </dl>
      </div>
    </Sheet>
  )
}
