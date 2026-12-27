import { useCallback, useRef, useState } from 'react'
import { useToast } from '../components/toast'
import { errorMessage } from './errors'

/** Runs one action at a time and shows a toast if it fails. Resolves to whether it worked. */
export function useTask() {
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const toast = useToast()
  const run = useCallback(
    async (task: () => Promise<unknown>) => {
      if (running.current) return false
      running.current = true
      setBusy(true)
      try {
        await task()
        return true
      } catch (error) {
        toast({ status: 'issue', message: errorMessage(error) })
        return false
      } finally {
        running.current = false
        setBusy(false)
      }
    },
    [toast],
  )
  return { busy, run }
}
