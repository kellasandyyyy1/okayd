import { FRAME } from './frame'

// lib/supabase.ts imports this, so no connection is made until it's done.
// Left out of the published app.
if (import.meta.env.DEV && window.parent !== window && window.name?.startsWith(FRAME)) {
  ;(await import('./install')).install(window.name.slice(FRAME.length))
}
