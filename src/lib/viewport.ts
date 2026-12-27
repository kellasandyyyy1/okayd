import { useSyncExternalStore } from 'react'

export type Layout = 'phone' | 'tablet' | 'desktop'

// Same widths as the tablet and desktop breakpoints in index.css.
const tablet = matchMedia('(width >= 48rem)')
const desktop = matchMedia('(width >= 75rem)')

function subscribe(notify: () => void) {
  tablet.addEventListener('change', notify)
  desktop.addEventListener('change', notify)
  return () => {
    tablet.removeEventListener('change', notify)
    desktop.removeEventListener('change', notify)
  }
}

export function useLayout(): Layout {
  return useSyncExternalStore(subscribe, () =>
    desktop.matches ? 'desktop' : tablet.matches ? 'tablet' : 'phone',
  )
}

// Same as tablet:landscape: in the styles.
const sideBySide = matchMedia('(width >= 48rem) and (orientation: landscape)')

function subscribeSideBySide(notify: () => void) {
  sideBySide.addEventListener('change', notify)
  return () => sideBySide.removeEventListener('change', notify)
}

/** Wide and on its side: room for two halves next to each other. */
export function useSideBySide() {
  return useSyncExternalStore(subscribeSideBySide, () => sideBySide.matches)
}

/**
 * Keeps --visible-top / --visible-height equal to the area above the on-screen
 * keyboard, and sets data-keyboard on <html> while it is open. iOS Safari
 * overlays the keyboard instead of resizing the page, so CSS alone can't do it.
 */
export function trackVisibleArea() {
  const view = window.visualViewport
  if (!view) return
  const root = document.documentElement
  let width = 0
  let tallest = 0

  function update() {
    if (!view || view.scale > 1.01) return // pinch zoom, not a keyboard
    if (view.width !== width) {
      width = view.width
      tallest = 0
    }
    tallest = Math.max(tallest, view.height)
    const typing = document.activeElement?.matches('input, textarea, [contenteditable]') ?? false
    root.style.setProperty('--visible-top', `${view.offsetTop}px`)
    root.style.setProperty('--visible-height', `${view.height}px`)
    root.toggleAttribute('data-keyboard', typing && tallest - view.height > 120)
  }

  update()
  view.addEventListener('resize', update)
  view.addEventListener('scroll', update)
}
