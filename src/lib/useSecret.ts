import { useState, type SyntheticEvent } from 'react'

/** Whether a password or code is being typed, so Kay can look away. Spread watch on the form. */
export function useSecret() {
  const [secret, setSecret] = useState(false)
  const look = (event: SyntheticEvent) => {
    const { type, autocomplete } = event.target as HTMLInputElement
    setSecret(type === 'password' || autocomplete?.endsWith('-password') || (event.type === 'input' && autocomplete === 'one-time-code'))
  }
  const stop = () => setSecret(false)
  return { secret, stop, watch: { onFocus: look, onInput: look, onBlur: stop } }
}
