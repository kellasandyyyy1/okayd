import { useCallback, useEffect, useRef, useState } from 'react'
import { errorMessage } from './errors'
import { onChanged } from './live'

type State<T> = { key: string; data?: T; error?: string }
type Options = {
  /** Seconds between refreshes while the page is visible. */
  every?: number
  /** Wait for the server instead of starting from the last copy. For forms, which keep what they start with. */
  fresh?: boolean
}

// The last copy of each thing, so going back to a page shows it at once.
const cache = new Map<string, unknown>()

/** The last copy, if there is one. */
export function peek<T>(key: string) {
  return cache.get(key) as T | undefined
}

/** When someone else signs in. */
export function clearCache() {
  cache.clear()
}

/** Loads data for a key, and again when something changed or the person comes back to the tab. */
export function useQuery<T>(key: string, load: () => Promise<T>, { every, fresh = false }: Options = {}) {
  const start = (): State<T> => ({ key, data: fresh ? undefined : peek<T>(key) })
  const [state, setState] = useState<State<T>>(start)
  const latest = useRef(load)
  const run = useRef(0)
  useEffect(() => {
    latest.current = load
  })

  const reload = useCallback(async () => {
    const current = ++run.current
    try {
      const data = await latest.current()
      if (current !== run.current) return
      cache.set(key, data)
      setState({ key, data })
    } catch (error) {
      // Keep showing what we have if a background refresh fails.
      if (current === run.current) setState((old) => ({ key, data: old.key === key ? old.data : undefined, error: errorMessage(error) }))
    }
  }, [key])

  /** Shows a change before the server confirms it. Never for payments. */
  const mutate = useCallback(
    (change: (data: T) => T) => {
      const known = peek<T>(key)
      if (known === undefined) return
      run.current++ // an answer already on its way is older than this
      const data = change(known)
      cache.set(key, data)
      setState({ key, data })
    },
    [key],
  )

  useEffect(() => {
    void reload()
    const counter = run
    const onVisible = () => document.visibilityState === 'visible' && void reload()
    document.addEventListener('visibilitychange', onVisible)
    const stopListening = onChanged(onVisible)
    const timer = every ? setInterval(onVisible, every * 1000) : undefined
    return () => {
      counter.current++
      document.removeEventListener('visibilitychange', onVisible)
      stopListening()
      clearInterval(timer)
    }
  }, [reload, every])

  const current = state.key === key ? state : start()
  return { data: current.data, error: current.data === undefined ? current.error : undefined, reload, mutate }
}
