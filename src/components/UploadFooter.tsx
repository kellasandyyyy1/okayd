import type { ReactNode } from 'react'
import { formatProgress } from '../lib/files'
import type { useUpload } from '../lib/upload'
import { useLayout } from '../lib/viewport'
import { Button } from './Button'
import { Kay } from './Kay'

type Props = { upload: ReturnType<typeof useUpload>; label: string; onSubmit: () => void }

/** On phone the button gets the whole width, and Kay stands at the top instead: see UploadIntro. */
export function UploadFooter(props: Props) {
  const phone = useLayout() === 'phone'
  return (
    <div className="flex items-center gap-4">
      {!phone && <UploadKay upload={props.upload} />}
      <div className="min-w-0 flex-1">
        <Controls {...props} />
      </div>
    </div>
  )
}

function UploadKay({ upload: { busy, error } }: Pick<Props, 'upload'>) {
  return <Kay state={busy ? 'uploading' : error ? 'error' : 'idle'} />
}

/** Opens an upload sheet. */
export function UploadIntro({ upload, children }: Pick<Props, 'upload'> & { children: ReactNode }) {
  const phone = useLayout() === 'phone'
  return (
    <div className="flex items-center gap-3">
      {phone && <UploadKay upload={upload} />}
      <p className="min-w-0 flex-1 text-pretty">{children}</p>
    </div>
  )
}

/** The button turns into progress and Cancel in the same space, so nothing moves. */
function Controls({ upload: { busy, progress, sending, error, cancel }, label, onSubmit }: Props) {
  if (!busy) {
    return (
      <Button variant="primary" onClick={onSubmit} className="w-full tablet:w-auto">
        {error ? 'Try again' : label}
      </Button>
    )
  }
  const share = progress ? Math.round((progress.loaded / progress.total) * 100) : 0
  return (
    <div className="flex h-11 items-center gap-4">
      <div className="grid min-w-0 flex-1 gap-2">
        <p className="flex justify-between gap-2 text-xs tabular-nums">
          <span className="truncate">{sending ? `Uploading ${formatProgress(progress!.loaded, progress!.total)}` : progress ? 'Saving' : 'Getting ready'}</span>
          {sending && <span>{share}%</span>}
        </p>
        <div role="progressbar" aria-label="Upload" aria-valuenow={share} className="h-1 overflow-hidden rounded-full bg-fill">
          <div className="h-full origin-left bg-ink transition-transform" style={{ transform: `scaleX(${share / 100})` }} />
        </div>
      </div>
      <Button disabled={!sending} onClick={cancel}>
        Cancel
      </Button>
    </div>
  )
}

/** Stays until the next try. In a sheet it goes above the button, where it's always in view. */
export function UploadError({ children }: { children?: string }) {
  return (
    <p role="alert" className="text-pretty text-issue empty:hidden">
      {children && `${children} Nothing you entered was lost.`}
    </p>
  )
}
