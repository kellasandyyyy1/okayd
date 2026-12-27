import { useEffect } from 'react'

const KEY = 'okayd-rows'

function read(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}

/** How many rows a list had last time, so its skeleton is the right height. */
export function useRememberedRows(name: string, rows: number | undefined, first: number) {
  useEffect(() => {
    if (rows === undefined) return
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...read(), [name]: rows }))
    } catch {
      // Storage is blocked: the skeleton uses its default.
    }
  }, [name, rows])
  return rows ?? read()[name] ?? first
}
