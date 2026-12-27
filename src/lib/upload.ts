import { useCallback, useEffect, useRef, useState } from 'react'
import { errorMessage } from './errors'

export type Progress = { loaded: number; total: number }
export type UploadOptions = { signal?: AbortSignal; onProgress?: (progress: Progress) => void }

class Canceled extends Error {}

/** fetch can't report how much has been sent, so this uses the older API that can. */
export function send(url: string, headers: Record<string, string>, body: File | FormData, { signal, onProgress }: UploadOptions = {}) {
  return new Promise<{ ok: boolean; data: unknown }>((resolve, reject) => {
    if (signal?.aborted) return reject(new Canceled())
    const request = new XMLHttpRequest()
    request.open('POST', url)
    request.responseType = 'json'
    for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value)
    request.upload.onprogress = ({ loaded, total }) => onProgress?.({ loaded, total })
    request.onload = () => resolve({ ok: request.status >= 200 && request.status < 300, data: request.response })
    request.onerror = () => reject(new TypeError('Network request failed'))
    request.onabort = () => reject(new Canceled())
    signal?.addEventListener('abort', () => request.abort(), { once: true })
    request.send(body)
  })
}

type State = { busy: boolean; progress?: Progress; error?: string }

/** One upload at a time, with progress, cancel, and an error that stays until the next try. */
export function useUpload() {
  const [state, setState] = useState<State>({ busy: false })
  const running = useRef<AbortController>(undefined)

  const start = useCallback(async (task: (options: Required<UploadOptions>) => Promise<void>) => {
    if (running.current) return false
    const controller = new AbortController()
    running.current = controller
    setState({ busy: true })
    try {
      await task({ signal: controller.signal, onProgress: (progress) => setState({ busy: true, progress }) })
      setState({ busy: false })
      return true
    } catch (error) {
      setState({ busy: false, error: error instanceof Canceled ? undefined : errorMessage(error) })
      return false
    } finally {
      running.current = undefined
    }
  }, [])
  const cancel = useCallback(() => running.current?.abort(), [])
  const reset = useCallback(() => setState({ busy: false }), [])

  // The browser asks before closing a tab that's still sending.
  useEffect(() => {
    if (!state.busy) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [state.busy])
  useEffect(() => () => running.current?.abort(), [])

  // Once everything is sent, the server may already have saved it.
  const sending = state.busy && state.progress !== undefined && state.progress.loaded < state.progress.total
  return { ...state, sending, start, cancel, reset }
}
