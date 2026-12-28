import { IconAlertCircle, IconFile, IconFileTypePdf, IconFileZip, IconPlus, IconX } from '@tabler/icons-react'
import { motion } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { cx } from '../lib/cx'
import { acceptOf, checkFile, extensionOf, typeOf } from '../lib/files'
import { IconButton } from './Button'

type Props = {
  label: string
  hint?: string
  error?: string
  types: string[]
  maxBytes: number
  file: File | null
  onChange: (file: File | null) => void
  disabled?: boolean
}

/** Tap to choose, or drop a file on desktop. Wrong types and sizes are refused here. */
export function FileInput({ label, hint, error, types, maxBytes, file, onChange, disabled }: Props) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [problem, setProblem] = useState<string>()
  const shown = problem ?? error

  function choose(next: File | undefined) {
    if (!next) return
    const found = checkFile(next, types, maxBytes)
    setProblem(found)
    onChange(found ? null : next)
  }

  return (
    <div className="grid grid-cols-1 gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div
        onDragOver={(event) => {
          event.preventDefault()
          if (!disabled) setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault()
          setOver(false)
          if (!disabled) choose(event.dataTransfer.files[0])
        }}
        className={cx(
          'relative flex min-h-18 items-center gap-3 rounded-[1.125rem] border pl-3 transition-colors has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-ink',
          file ? 'border-(--field-line)' : 'border-dashed',
          over ? 'border-ink bg-fill' : shown ? 'border-issue bg-issue-fill' : file ? 'bg-field' : 'border-control bg-field active:bg-fill desktop:hover:border-ink',
        )}
      >
        {file ? (
          <Thumbnail key={`${file.name} ${file.size} ${file.lastModified}`} file={file} loading={disabled} />
        ) : (
          <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-xl bg-ink text-on-ink">
            <IconPlus size={20} stroke={2} />
          </span>
        )}
        <span className="min-w-0 flex-1 py-2">
          {file ? (
            <>
              <span className="block truncate font-medium">{file.name}</span>
              <span className="block text-xs text-muted">
                {kindOf(file)}
                {!disabled && (
                  <>
                    , <span className="desktop:hidden">tap</span>
                    <span className="hidden desktop:inline">click</span> to replace
                  </>
                )}
              </span>
            </>
          ) : (
            <>
              <span className="font-medium">Choose a file</span>
              <span className="hidden text-muted desktop:inline"> or drop it here</span>
            </>
          )}
        </span>
        <input
          ref={input}
          id={id}
          type="file"
          accept={acceptOf(types)}
          disabled={disabled}
          aria-invalid={shown ? true : undefined}
          aria-describedby={shown || hint ? `${id}-note` : undefined}
          onChange={(event) => {
            choose(event.target.files?.[0])
            event.target.value = '' // so the same file can be chosen again
          }}
          className="absolute inset-0 cursor-pointer opacity-0 file:cursor-pointer disabled:cursor-default"
        />
        {file && !disabled && (
          <IconButton
            icon={IconX}
            label={`Remove ${file.name}`}
            className="mr-1.5"
            onClick={() => {
              onChange(null)
              input.current?.focus()
            }}
          />
        )}
      </div>
      {(shown || hint) && (
        <p id={`${id}-note`} className={cx('flex items-start gap-1 text-xs', shown ? 'text-issue' : 'text-muted')}>
          {shown && <IconAlertCircle size={16} stroke={1.75} aria-hidden="true" className="shrink-0" />}
          {shown || hint}
        </p>
      )}
    </div>
  )
}

function kindOf(file: File) {
  const type = typeOf(file)
  if (type.startsWith('video/')) return 'Video'
  return type.startsWith('image/') ? 'Image' : `${extensionOf(file).toUpperCase()} file`
}

/** The picture or first frame, so they can see it's the right file. */
function Thumbnail({ file, loading }: { file: File; loading?: boolean }) {
  const image = useRef<HTMLImageElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const type = typeOf(file)
  const kind = type.startsWith('video/') ? 'video' : ['image/jpeg', 'image/png', 'image/webp'].includes(type) ? 'image' : undefined
  useEffect(() => {
    const url = URL.createObjectURL(file)
    if (image.current) image.current.src = url
    if (video.current) video.current.src = `${url}#t=0.1`
    return () => URL.revokeObjectURL(url)
  }, [file])

  const Glyph = extensionOf(file) === 'pdf' ? IconFileTypePdf : extensionOf(file) === 'zip' ? IconFileZip : IconFile
  return (
    <motion.span
      aria-hidden="true"
      initial={{ opacity: 0, scale: 0.7 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 24, opacity: { duration: 0.15 } }}
      className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-fill"
    >
      {kind === 'image' && <img ref={image} alt="" className="size-full object-cover" />}
      {kind === 'video' && <video ref={video} muted playsInline preload="metadata" className="size-full object-cover" />}
      {!kind && <Glyph size={24} stroke={1.75} />}
      {loading && <span className="upload-sheen" />}
    </motion.span>
  )
}
