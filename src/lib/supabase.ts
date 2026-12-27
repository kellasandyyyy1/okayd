import { createClient } from '@supabase/supabase-js'
import '../samples/start'

function setting(value: string | undefined): string {
  if (!value) throw new Error('Missing Supabase settings. Copy .env.example to .env.local and fill it in.')
  return value
}

export const url = setting(import.meta.env.VITE_SUPABASE_URL)
export const key = setting(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)

export const supabase = createClient(url, key)
