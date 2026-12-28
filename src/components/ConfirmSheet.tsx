import type { ReactNode } from 'react'
import { Button } from './Button'
import { Sheet } from './Sheet'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  confirmLabel: string
  /** Makes the confirm button red. */
  danger?: boolean
  busy: boolean
  onConfirm: () => void
  children: ReactNode
}

export function ConfirmSheet({ open, onClose, title, confirmLabel, danger, busy, onConfirm, children }: Props) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <div className="flex gap-3">
          <Button variant={danger ? 'danger' : 'primary'} loading={busy} onClick={onConfirm} className="flex-1 tablet:flex-none">
            {confirmLabel}
          </Button>
          <Button disabled={busy} onClick={onClose} className="flex-1 tablet:flex-none">
            Cancel
          </Button>
        </div>
      }
    >
      <div className="grid gap-3 text-pretty">{children}</div>
    </Sheet>
  )
}
