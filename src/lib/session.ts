import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'
import { forgetOnServer } from './push'
import { supabase } from './supabase'
import { clearDrafts } from './useDraft'

/** undefined while the saved session loads, null when signed out. */
export const SessionContext = createContext<Session | null | undefined>(undefined)

export async function signOut() {
  await Promise.race([forgetOnServer('this'), new Promise((resolve) => setTimeout(resolve, 3000))]) // a slow connection doesn't keep anyone signed in
  const { error } = await supabase.auth.signOut({ scope: 'local' })
  if (error) throw error
  clearDrafts()
}

export function useSession() {
  return useContext(SessionContext)
}
