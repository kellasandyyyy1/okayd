import { IconX } from '@tabler/icons-react'
import { AnimatePresence, motion, useSpring, useTransform } from 'motion/react'
import { useEffect, type ReactNode } from 'react'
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

/** The button itself fills up as the files go, so nothing moves. */
function Controls({ upload, label, onSubmit }: Props) {
  if (upload.busy) return <Uploading upload={upload} />
  return (
    <Button variant="primary" onClick={onSubmit} className="w-full tablet:w-auto">
      {upload.error ? 'Try again' : label}
    </Button>
  )
}

function Uploading({ upload: { progress, sending, cancel } }: Pick<Props, 'upload'>) {
  const share = progress ? progress.loaded / progress.total : 0
  // Progress arrives in jumps. The spring turns them into one steady glide.
  const glide = useSpring(0, { stiffness: 60, damping: 20, mass: 0.8 })
  useEffect(() => glide.set(share), [glide, share])
  const x = useTransform(glide, (value) => `${Math.min(value, 1) * 100 - 100}%`)
  const stage = sending ? 'Uploading' : progress ? 'Finishing' : 'Getting ready'

  return (
    <div className="shadow-primary relative flex h-11 w-full items-center rounded-control bg-ink text-sm font-medium text-on-ink tablet:max-w-80">
      <div role="progressbar" aria-label="Upload" aria-valuenow={Math.round(share * 100)} aria-valuetext={stage} className="absolute inset-0 overflow-hidden rounded-control">
        <motion.div style={{ x }} className="absolute inset-0 rounded-r-control bg-on-ink/18" />
        <div className="upload-sheen" />
      </div>
      <span className="pointer-events-none relative grid flex-1 pl-11 text-center">
        <AnimatePresence initial={false}>
          <motion.span
            key={stage}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="col-start-1 row-start-1 whitespace-nowrap"
          >
            <span className="upload-text">{stage}</span>
          </motion.span>
        </AnimatePresence>
      </span>
      <button
        type="button"
        aria-label="Cancel"
        title="Cancel"
        disabled={!sending}
        onClick={cancel}
        className="group relative grid size-11 shrink-0 place-items-center rounded-control transition-opacity duration-300 focus-visible:outline-2 focus-visible:-outline-offset-6 focus-visible:outline-on-ink disabled:opacity-0 desktop:hover:opacity-70"
      >
        <IconX size={18} stroke={2} aria-hidden="true" className="transition-transform duration-300 group-active:scale-90 group-disabled:scale-50" />
      </button>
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
