import { IconExternalLink, IconFileTypePdf } from '@tabler/icons-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cx } from '../lib/cx'
import { formatPeso } from '../lib/money'
import { useLayout } from '../lib/viewport'
import { Button } from './Button'
import { Sheet } from './Sheet'
import { Skeleton } from './Skeleton'

type Props = {
  open: boolean
  onClose: () => void
  amount: number
  reference: string
  /** Asked each time it opens, since links stop working after a while. */
  load: () => Promise<{ url: string; pdf: boolean }>
  footer?: ReactNode
}

/** The receipt a client sent, under the details to compare it with. */
export function ReceiptViewer({ open, onClose, amount, reference, load, footer }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title="Receipt" footer={footer}>
      <div className="grid grid-cols-1 gap-4">
        <dl className="grid gap-2 [&_dd]:min-w-0 [&_dd]:text-right [&_dd]:font-medium [&_dd]:break-words [&_dd]:tabular-nums [&_dt]:shrink-0 [&_dt]:text-muted [&>div]:flex [&>div]:justify-between [&>div]:gap-4">
          <div>
            <dt>Amount</dt>
            <dd>{formatPeso(amount)}</dd>
          </div>
          <div>
            <dt>Reference number</dt>
            <dd>{reference}</dd>
          </div>
        </dl>
        <Receipt load={load} />
      </div>
    </Sheet>
  )
}

function Receipt({ load }: Pick<Props, 'load'>) {
  const desktop = useLayout() === 'desktop'
  const latest = useRef(load)
  const [file, setFile] = useState<{ url: string; pdf: boolean }>()
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [tries, setTries] = useState(0)

  useEffect(() => {
    let current = true
    latest.current().then(
      (next) => current && setFile(next),
      () => current && setFailed(true),
    )
    return () => {
      current = false
    }
  }, [tries])

  if (failed) {
    return (
      <div role="alert" className="grid justify-items-center gap-3 rounded-[1.125rem] bg-fill px-4 py-10 text-center">
        <p className="text-pretty text-muted">The receipt didn’t load. Check your connection.</p>
        <Button
          onClick={() => {
            setFailed(false)
            setLoaded(false)
            setFile(undefined)
            setTries(tries + 1)
          }}
        >
          Try again
        </Button>
      </div>
    )
  }

  // Phones can't show a PDF inside a page.
  if (file?.pdf) {
    return (
      <a href={file.url} target="_blank" rel="noopener noreferrer" className="grid h-40 place-content-center justify-items-center gap-3 rounded-[1.125rem] bg-fill font-medium transition-colors desktop:hover:bg-control/40">
        <IconFileTypePdf size={32} stroke={1.5} aria-hidden="true" />
        <span className="inline-flex items-center gap-1.5">
          Open PDF receipt
          <IconExternalLink size={16} stroke={1.75} aria-hidden="true" />
          <span className="sr-only">(opens in a new tab)</span>
        </span>
      </a>
    )
  }

  return (
    <div className="grid gap-1">
      <div className={cx('relative overflow-hidden rounded-[1.125rem] border bg-fill', !loaded && 'aspect-[3/4]')}>
        {!loaded && <Skeleton className="absolute inset-0 rounded-none" />}
        {file && (
          <a href={file.url} target="_blank" rel="noopener noreferrer" aria-label="Receipt, open full size in a new tab" className="block focus-visible:-outline-offset-2">
            <img src={file.url} alt="Payment receipt" onLoad={() => setLoaded(true)} onError={() => setFailed(true)} className={cx('w-full transition-opacity duration-300', !loaded && 'opacity-0')} />
          </a>
        )}
      </div>
      {loaded && <p className="text-center text-xs text-muted">{desktop ? 'Click' : 'Tap'} the receipt to open it full size.</p>}
    </div>
  )
}
