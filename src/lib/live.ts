import { supabase } from './supabase'

const EVENT = 'okayd:changed'

let timer: ReturnType<typeof setTimeout> | undefined
/** One click can change several rows. Loads once for all of them. */
function announce() {
  clearTimeout(timer)
  timer = setTimeout(() => window.dispatchEvent(new Event(EVENT)), 150)
}

/** Listens on a private channel. Messages are empty: they only say to load again. */
export function listen(topic: string) {
  let stopped = false
  let stop = () => {}
  void supabase.realtime.setAuth().then(() => {
    if (stopped) return
    const channel = supabase
      .channel(topic, { config: { private: true } })
      .on('broadcast', { event: 'changed' }, announce)
      // Also after a lost connection comes back, for whatever was missed.
      .subscribe((status) => status === 'SUBSCRIBED' && announce())
    stop = () => void supabase.removeChannel(channel)
  })
  return () => {
    stopped = true
    stop()
  }
}

export function onChanged(run: () => void) {
  window.addEventListener(EVENT, run)
  return () => window.removeEventListener(EVENT, run)
}
