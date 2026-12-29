/** The app is a page of its own, so these are plain links. */
export const APP = '/webapp'
export const SIGN_IN = `${APP}/signin`
export const SIGN_UP = `${APP}/signup`

/** Only to choose the words on a button. The app checks for real. */
export function wasSignedIn() {
  try {
    return Object.keys(localStorage).some((key) => /^sb-.*-auth-token$/.test(key))
  } catch {
    return false
  }
}

const base = 'inline-flex h-12 items-center justify-center gap-2 rounded-[0.875rem] px-5 text-base font-medium whitespace-nowrap select-none transition-[background-color,box-shadow,scale] active:scale-[0.98]'
export const primary = `${base} shadow-primary bg-ink text-on-ink active:bg-ink-hover desktop:hover:bg-ink-hover`
export const soft = `${base} bg-fill text-ink desktop:hover:bg-line`
