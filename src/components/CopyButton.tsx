import { IconCheck, IconCopy } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { IconButton } from './Button'
import { useToast } from './toast'

/** Turns into a check for a moment, so the page isn't covered by a notice. */
export function CopyButton({ label, value }: { label: string; value: string }) {
  const toast = useToast()
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])
  return (
    <>
      <IconButton
        icon={copied ? IconCheck : IconCopy}
        label={`Copy ${label}`}
        onClick={() =>
          navigator.clipboard.writeText(value).then(
            () => setCopied(true),
            () => toast({ status: 'issue', message: 'Copying didn’t work. Press and hold the text instead.' }),
          )
        }
      />
      <span role="status" className="sr-only">
        {copied && `${label} copied`}
      </span>
    </>
  )
}
