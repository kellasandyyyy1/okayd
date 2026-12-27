import type { Session } from '@supabase/supabase-js'
import { useEffect, useState, type ReactNode } from 'react'
import { forgetThisDevice } from './push'
import { SessionContext } from './session'
import { supabase } from './supabase'
import { clearCache } from './useQuery'

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>()
  useEffect(() => {
    // Fires once with the saved session, then on every change.
    let user: string | undefined
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      if (next?.user.id !== user) clearCache()
      user = next?.user.id
      if (!next) void forgetThisDevice().catch(() => {}) // the next person here shouldn't see their clients
      setSession(next)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  return <SessionContext value={session}>{children}</SessionContext>
}
