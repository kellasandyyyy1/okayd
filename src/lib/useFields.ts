import { useRef, useState } from 'react'

type Values<K extends string> = Record<K, string>
type Errors<K extends string> = Partial<Record<K, string>>

/**
 * Checks each field when the person leaves it, and again as they fix it. Nothing
 * is marked wrong before it's been typed in or the form is sent.
 */
export function useFields<K extends string>(values: Values<K>, setValues: (values: Values<K>) => void, validate: (values: Values<K>) => Errors<K>) {
  const form = useRef<HTMLFormElement>(null)
  const [edited, setEdited] = useState<Partial<Record<K, boolean>>>({})
  const [shown, setShown] = useState<Partial<Record<K, boolean>>>({})
  const [refused, setRefused] = useState<Errors<K>>({})
  const errors = validate(values)

  const field = (name: K) => ({
    name,
    value: values[name],
    error: refused[name] ?? (shown[name] ? errors[name] : undefined),
    onChange: (event: { target: { value: string } }) => {
      const next = { ...values, [name]: event.target.value }
      setValues(next)
      if (!edited[name]) setEdited((old) => ({ ...old, [name]: true }))
      if (refused[name]) setRefused((old) => ({ ...old, [name]: undefined }))
      if (shown[name] && !validate(next)[name]) setShown((old) => ({ ...old, [name]: false }))
    },
    onBlur: () => {
      if ((edited[name] || values[name]) && errors[name]) setShown((old) => ({ ...old, [name]: true }))
    },
  })

  /** Shows every problem and goes to the first one. True when there are none. */
  function check() {
    const names = Object.keys(values) as K[]
    setShown(Object.fromEntries(names.map((name) => [name, Boolean(errors[name])])) as Partial<Record<K, boolean>>)
    const first = names.find((name) => errors[name])
    if (first) form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
    return !first
  }

  return { form, field, check, refuse: setRefused }
}
