import { IconExternalLink, IconFileTypePdf } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { Button } from '../../components/Button'
import { Skeleton } from '../../components/Skeleton'
import { fileUrl } from '../../lib/api'
import { cx } from '../../lib/cx'
import { useLayout } from '../../lib/viewport'

/** The receipt a client sent. */
export function ReceiptView({ path }: { path: string }) {
  const desktop = useLayout() === 'desktop'
  const [url, setUrl] = useState<string>()
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [tries, setTries] = useState(0)

  useEffect(() => {
    let current = true
    fileUrl('receipts', path).then(
      (next) => current && setUrl(next),
      () => current && setFailed(true),
    )
    return () => {
      current = false
    }
  }, [path, tries])

  if (failed) {
    return (
      <div role="alert" className="grid justify-items-center gap-3 rounded-[1.125rem] bg-fill px-4 py-10 text-center">
        <p className="text-pretty text-muted">The receipt didn’t load. Check your connection.</p>
        <Button
          onClick={() => {
            setFailed(false)
            setLoaded(false)
            setUrl(undefined)
            setTries(tries + 1)
          }}
        >
          Try again
        </Button>
      </div>
    )
  }

  // Phones can't show a PDF inside a page.
  if (path.endsWith('.pdf')) {
    if (!url) return <Skeleton className="h-40 rounded-[1.125rem]" />
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="grid h-40 place-content-center justify-items-center gap-3 rounded-[1.125rem] bg-fill font-medium transition-colors desktop:hover:bg-control/40">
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
        {url && (
          <a href={url} target="_blank" rel="noopener noreferrer" aria-label="Receipt, open full size in a new tab" className="block focus-visible:-outline-offset-2">
            <img src={url} alt="Receipt your client sent" onLoad={() => setLoaded(true)} onError={() => setFailed(true)} className={cx('w-full transition-opacity duration-300', !loaded && 'opacity-0')} />
          </a>
        )}
      </div>
      {loaded && <p className="text-center text-xs text-muted">{desktop ? 'Click' : 'Tap'} the receipt to open it full size.</p>}
    </div>
  )
}
