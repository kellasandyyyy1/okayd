import { useCallback, useEffect, useState } from 'react'

const PREFIX = 'okayd-draft:'
const MONTH = 30 * 24 * 60 * 60 * 1000

type Stored = { value: unknown; base: string; at: number }

// Old drafts don't pile up on the device.
try {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(PREFIX) && !(Date.now() - (JSON.parse(localStorage.getItem(key)!) as Stored).at < MONTH)) localStorage.removeItem(key)
  }
} catch {
  // Storage is blocked or unreadable: typing still works, it just isn't kept.
}

/** When someone signs out: the next person on this device shouldn't find what they were writing. */
export function clearDrafts() {
  try {
    for (const store of [localStorage, sessionStorage]) {
      for (const key of Object.keys(store)) if (key.startsWith(PREFIX)) store.removeItem(key)
    }
  } catch {
    // As above.
  }
}

function read<T>(store: () => Storage, key: string, base: string): T | undefined {
  try {
    const saved = JSON.parse(store().getItem(PREFIX + key) ?? 'null') as Stored | null
    // What it was based on has changed since, so it no longer fits.
    return saved?.base === base ? (saved.value as T) : undefined
  } catch {
    return undefined
  }
}

const device = () => localStorage
const tab = () => sessionStorage

/**
 * State that survives a reload, a closed tab or a failed request. Kept on this
 * device only, until it matches where it started. private: forgotten with the tab.
 */
export function useDraft<T>(key: string, initial: T, options?: { private?: boolean }) {
  const store = options?.private ? tab : device
  const [base, setBase] = useState(initial)
  const [value, setValue] = useState<T>(() => read<T>(store, key, JSON.stringify(initial)) ?? initial)
  const changed = JSON.stringify(value) !== JSON.stringify(base)

  useEffect(() => {
    try {
      if (changed) store().setItem(PREFIX + key, JSON.stringify({ value, base: JSON.stringify(base), at: Date.now() } satisfies Stored))
      else store().removeItem(PREFIX + key)
    } catch {
      // As above.
    }
  }, [store, key, value, base, changed])

  /** The value is saved for real now. */
  const settle = useCallback(
    (saved: T) => {
      setBase(saved)
      setValue(saved)
      try {
        store().removeItem(PREFIX + key) // now, in case the page is about to go
      } catch {
        // As above.
      }
    },
    [store, key],
  )
  const discard = useCallback(() => setValue(base), [base])
  return { value, setValue, changed, settle, discard }
}
