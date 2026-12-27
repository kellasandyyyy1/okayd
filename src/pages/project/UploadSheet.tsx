import { useRef, useState } from 'react'
import { FileInput } from '../../components/FileInput'
import { TextArea } from '../../components/Input'
import { Sheet } from '../../components/Sheet'
import { useToast } from '../../components/toast'
import { UploadError, UploadFooter, UploadIntro } from '../../components/UploadFooter'
import { addVersion, setFinal } from '../../lib/api'
import { FINAL_TYPES, MAX_WORK_BYTES, PREVIEW_TYPES, typeOf } from '../../lib/files'
import type { Project, Version } from '../../lib/types'
import { useUpload } from '../../lib/upload'
import { useDraft } from '../../lib/useDraft'
import { watermark } from '../../lib/watermark'

/** A new version, or the final file for one that exists. */
export type UploadTarget = 'version' | Version

type Props = { project: Project; target: UploadTarget | null; onClose: () => void; onDone: () => Promise<void>; onTell: () => void }

export function UploadSheet({ project, target, onClose, onDone, onTell }: Props) {
  const toast = useToast()
  const upload = useUpload()
  const { busy } = upload
  const [preview, setPreview] = useState<File | null>(null)
  const [final, setFinalFile] = useState<File | null>(null)
  const note = useDraft(`upload:${project.id}`, '')
  const [missing, setMissing] = useState(false)
  const form = useRef<HTMLDivElement>(null)
  // Trying again sends the same marked copy, so a finished upload isn't repeated.
  const marked = useRef<{ from: File; to: File }>(undefined)
  // Keeps the sheet's words steady while it slides away.
  const [last, setLast] = useState<UploadTarget>('version')
  if (target && target !== last) setLast(target)
  const adding = last === 'version'

  function close() {
    if (busy) return
    setPreview(null)
    setFinalFile(null)
    setMissing(false)
    upload.reset()
    onClose()
  }

  async function prepared(file: File) {
    if (!typeOf(file).startsWith('image/')) return file
    if (marked.current?.from !== file) marked.current = { from: file, to: await watermark(file, `Preview, ${project.title.slice(0, 40)}`) }
    return marked.current.to
  }

  async function submit() {
    if (adding ? !preview : !final) {
      setMissing(true)
      const first = form.current?.querySelector<HTMLElement>('input[type=file]')
      first?.focus({ preventScroll: true })
      first?.parentElement?.scrollIntoView({ block: 'center' })
      return
    }
    const worked = await upload.start(async (options) => {
      if (last === 'version') await addVersion(project.id, await prepared(preview!), final, note.value, options)
      else await setFinal(project.id, last, final!, options)
      await onDone()
    })
    if (!worked) return
    if (adding) note.settle('')
    marked.current = undefined
    toast({ message: adding ? 'Preview uploaded. Your client can see it now.' : 'Final file uploaded. It stays locked until the project is paid.', action: adding ? { label: 'Copy message', onClick: onTell } : undefined })
    setPreview(null)
    setFinalFile(null)
    setMissing(false)
    onClose()
  }

  const image = preview && typeOf(preview).startsWith('image/')
  return (
    <Sheet open={target !== null} onClose={close} title={adding ? 'Upload version' : `Final file for version ${last.number}`} 
      footer={
        <div className="grid gap-3">
          <UploadError>{upload.error}</UploadError>
          <UploadFooter upload={upload} label={adding ? 'Upload version' : 'Upload final file'} onSubmit={submit} />
        </div>
      }
    >
      <div ref={form} className="grid grid-cols-1 gap-6">
        <UploadIntro upload={upload}>{adding ? 'Your client sees the preview right away. The clean final stays locked until they pay.' : 'It stays locked until the project is paid.'}</UploadIntro>
        {adding && (
          <FileInput
            label="Preview"
            hint={
              image
                ? 'We’ll add a watermark and make it smaller before it uploads.'
                : preview
                  ? 'This uploads as it is. Make sure your watermark is already on it.'
                  : 'We add a watermark to images. Put your own on videos and PDFs first. Up to 50 MB.'
            }
            error={missing && !preview ? 'Choose a preview to upload.' : undefined}
            types={PREVIEW_TYPES}
            maxBytes={MAX_WORK_BYTES}
            file={preview}
            onChange={setPreview}
            disabled={busy}
          />
        )}
        <FileInput
          label={adding ? 'Clean final (optional)' : 'Clean final'}
          hint={adding ? 'You can add it later. Use a ZIP for several files.' : 'Use a ZIP for several files. Up to 50 MB.'}
          error={!adding && missing && !final ? 'Choose the final file to upload.' : undefined}
          types={FINAL_TYPES}
          maxBytes={MAX_WORK_BYTES}
          file={final}
          onChange={setFinalFile}
          disabled={busy}
        />
        {adding && <TextArea rows={2} label="Note for your client (optional)" maxLength={1000} placeholder="What changed in this version" value={note.value} onChange={(event) => note.setValue(event.target.value)} disabled={busy} />}
      </div>
    </Sheet>
  )
}
