import { useEffect, useState } from 'react'
import type { Comment } from './types'

const PREFIX = 'okayd-seen:'

function read(project: string) {
  try {
    return localStorage.getItem(PREFIX + project) ?? ''
  } catch {
    return '' // Storage is blocked: seen until the page closes.
  }
}

/**
 * How many of the client's comments haven't been on screen on this device. Being on
 * the project isn't enough, since on phone they're behind a button. Resolved ones
 * were dealt with somewhere, so they never count.
 */
export function useNewComments(project: string, comments: Comment[], showing: boolean) {
  const [seen, setSeen] = useState(() => read(project))
  const theirs = comments.filter((comment) => comment.author === 'client')
  const latest = theirs.reduce((last, { created_at }) => (created_at > last ? created_at : last), '')

  if (showing && latest > seen) setSeen(latest)

  useEffect(() => {
    try {
      if (seen > read(project)) localStorage.setItem(PREFIX + project, seen)
    } catch {
      // As above.
    }
  }, [seen, project])

  return showing ? 0 : theirs.filter((comment) => !comment.resolved_at && comment.created_at > seen).length
}
