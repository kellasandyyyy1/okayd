import { IconBrandGoogleDrive, IconUpload } from '@tabler/icons-react'
import { useRef, useState } from 'react'
import { FileInput } from '../../components/FileInput'
import { Input, TextArea } from '../../components/Input'
import { DrivePlayer } from '../../components/preview/DrivePlayer'
import { Sheet } from '../../components/Sheet'
import { useToast } from '../../components/toast'
import { UploadError, UploadFooter, UploadIntro } from '../../components/UploadFooter'
import { addVersion, setFinal } from '../../lib/api'
import { driveError, drivePreview } from '../../lib/drive'
import { FINAL_TYPES, MAX_WORK_BYTES, PREVIEW_TYPES, typeOf } from '../../lib/files'
import type { Project, Version } from '../../lib/types'
import { useUpload } from '../../lib/upload'
import { useDraft } from '../../lib/useDraft'
import { watermark } from '../../lib/watermark'

/** A new version, or the final file for one that exists. */
export type UploadTarget = 'version' | Version

type Props = { project: Project; target: UploadTarget | null; /** Dropped on the page, already checked. */ dropped?: File; onClose: () => void; onDone: () => Promise<void>; onTell: () => void }

export function UploadSheet({ project, target, dropped, onClose, onDone, onTell }: Props) {
  const toast = useToast()
  const upload = useUpload()
  const { busy } = upload
  const [preview, setPreview] = useState<File | null>(null)
  const [source, setSource] = useState<Source>('file')
  const [link, setLink] = useState('')
  const [taken, setTaken] = useState<File>()
  if (dropped !== taken) {
    setTaken(dropped)
    if (dropped) {
      setPreview(dropped)
      setSource('file')
    }
  }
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

  const linking = adding && source === 'link'
  const linked = linking ? drivePreview(link) : undefined

  function clear() {
    setPreview(null)
    setLink('')
    setSource('file')
    setFinalFile(null)
    setMissing(false)
  }

  function close() {
    if (busy) return
    clear()
    upload.reset()
    onClose()
  }

  async function prepared(file: File) {
    if (!typeOf(file).startsWith('image/')) return file
    if (marked.current?.from !== file) marked.current = { from: file, to: await watermark(file, `Preview, ${project.title.slice(0, 40)}`) }
    return marked.current.to
  }

  async function submit() {
    if (linking ? !linked : adding ? !preview : !final) {
      setMissing(true)
      const first = form.current?.querySelector<HTMLElement>(linking ? 'input[type=url]' : 'input[type=file]')
      first?.focus({ preventScroll: true })
      first?.parentElement?.scrollIntoView({ block: 'center' })
      return
    }
    const worked = await upload.start(async (options) => {
      if (last === 'version') await addVersion(project.id, linked ? { link: linked } : await prepared(preview!), final, note.value, options)
      else await setFinal(project.id, last, final!, options)
      await onDone()
    })
    if (!worked) return
    if (adding) note.settle('')
    marked.current = undefined
    toast({ message: adding ? `Preview ${linked ? 'added' : 'uploaded'}. Your client can see it now.` : 'Final file uploaded. It stays locked until the project is paid.', action: adding ? { label: 'Copy message', onClick: onTell } : undefined })
    clear()
    onClose()
  }

  const image = preview && typeOf(preview).startsWith('image/')
  return (
    <Sheet open={target !== null} onClose={close} title={adding ? 'Upload version' : `Final file for version ${last.number}`} 
      footer={
        <div className="grid gap-3">
          <UploadError>{upload.error}</UploadError>
          <UploadFooter upload={upload} label={linking ? 'Add version' : adding ? 'Upload version' : 'Upload final file'} onSubmit={submit} />
        </div>
      }
    >
      <div ref={form} className="grid grid-cols-1 gap-6">
        <UploadIntro upload={upload}>{adding ? 'Your client sees the preview right away. The clean final stays locked until they pay.' : 'It stays locked until the project is paid.'}</UploadIntro>
        {adding && (
          <div className="grid grid-cols-1 gap-4">
            <SourcePicker source={source} disabled={busy} onChange={(next) => (setSource(next), setMissing(false))} />
            {linking ? (
              <>
                <Input
                  kind="url"
                  label="Google Drive link"
                  placeholder="drive.google.com/file/d/…"
                  autoComplete="off"
                  enterKeyHint="done"
                  value={link}
                  onChange={(event) => setLink(event.target.value)}
                  error={missing || link.trim() ? driveError(link) : undefined}
                  hint={linked ? undefined : 'A video, image or PDF. In Drive, tap Share, then Copy link.'}
                  disabled={busy}
                />
                {linked && (
                  <div className="aspect-video overflow-hidden rounded-[1.125rem]">
                    <DrivePlayer key={linked} url={linked} label="How the preview looks to your client" asStranger />
                  </div>
                )}
                <div className="grid gap-1 rounded-[1.125rem] bg-fill p-4">
                  <p className="font-medium">Before you add it, in Drive</p>
                  <ul className="grid list-disc gap-1 pl-5 text-pretty text-muted">
                    <li>Set access to “Anyone with the link”, as Viewer. Otherwise your client can’t watch it.</li>
                    <li>Turn off downloads in the sharing settings, and put your watermark on it. We can’t do either from here.</li>
                    <li>Keep the file there until the project is done.</li>
                  </ul>
                </div>
              </>
            ) : (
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
          </div>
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

type Source = 'file' | 'link'
const sources = [
  { id: 'file', label: 'Upload a file', icon: IconUpload },
  { id: 'link', label: 'Google Drive', icon: IconBrandGoogleDrive },
] as const

function SourcePicker({ source, disabled, onChange }: { source: Source; disabled: boolean; onChange: (source: Source) => void }) {
  return (
    <fieldset disabled={disabled} className="grid grid-cols-2 rounded-full bg-fill p-1">
      <legend className="sr-only">Where the preview is</legend>
      {sources.map(({ id, label, icon: Glyph }) => (
        <label
          key={id}
          className="relative flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap text-muted transition-[color,background-color,box-shadow] duration-200 has-checked:bg-tab has-checked:text-ink has-checked:shadow-tab has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink desktop:hover:text-ink"
        >
          <input type="radio" name="preview-source" checked={source === id} onChange={() => onChange(id)} className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0" />
          <Glyph size={18} stroke={1.75} aria-hidden="true" className="max-[359px]:hidden" />
          {label}
        </label>
      ))}
    </fieldset>
  )
}
