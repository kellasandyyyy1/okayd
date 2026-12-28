import { IconExternalLink } from '@tabler/icons-react'
import { useState } from 'react'
import { Skeleton } from '../Skeleton'

// Loads it without the viewer's Google sign-in, so it looks as it does to a stranger. Chrome and Edge only.
const SIGNED_OUT = { credentialless: true }

/** Google's own player, for a video, image or PDF kept in Drive. */
export function DrivePlayer({ url, label, asStranger }: { url: string; label: string; asStranger?: boolean }) {
  const [loaded, setLoaded] = useState(false)
  return (
    <div className="relative size-full bg-stage">
      {!loaded && <Skeleton className="absolute inset-0 rounded-none" />}
      <iframe
        {...(asStranger && SIGNED_OUT)}
        src={url}
        title={label}
        allow="autoplay; fullscreen"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        className="relative size-full border-0"
      />
    </div>
  )
}

/** For when the player is too small, or asks to sign in. */
export function DriveLink({ url }: { url: string }) {
  return (
    <a href={url.replace('/preview', '/view')} target="_blank" rel="noopener noreferrer" className="-my-1 inline-flex h-11 items-center gap-1.5 justify-self-start font-medium text-muted underline underline-offset-4 transition-colors desktop:hover:text-ink">
      Open in Google Drive
      <IconExternalLink size={16} stroke={1.75} aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  )
}
