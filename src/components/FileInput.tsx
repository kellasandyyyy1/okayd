import { IconAlertCircle, IconFile, IconUpload, IconX } from '@tabler/icons-react'
import { useId, useRef, useState } from 'react'
import { cx } from '../lib/cx'
import { acceptOf, checkFile, formatSize } from '../lib/files'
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
    <div className="grid gap-2">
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
          'relative flex min-h-16 items-center gap-3 rounded-[14px] border border-dashed pl-4 transition-colors has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-ink',
          over ? 'border-ink bg-fill' : shown ? 'border-issue bg-issue-fill' : 'border-control bg-field desktop:hover:border-ink',
        )}
      >
        {file ? <IconFile size={20} stroke={1.75} aria-hidden="true" className="shrink-0" /> : <IconUpload size={20} stroke={1.75} aria-hidden="true" className="shrink-0" />}
        <span className="min-w-0 flex-1 py-2">
          {file ? (
            <>
              <span className="block truncate font-medium">{file.name}</span>
              <span className="block text-xs text-muted tabular-nums">{formatSize(file.size)}</span>
            </>
          ) : (
            <>
              Choose a file<span className="hidden desktop:inline"> or drop it here</span>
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
            className="mr-2"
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
