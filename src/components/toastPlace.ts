const GAP = 8
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize)

/**
 * Puts the toasts at the bottom of what's being scrolled ([data-toast-area]): the open
 * sheet, or the page. That area gets shorter by the same amount, as a clear border, so
 * they never cover a control and nothing moves. Without room, they stay where CSS has them.
 * Returns how to undo it.
 */
export function placeToasts(toasts: HTMLElement) {
  let area: HTMLElement | null = null
  let sheet: HTMLElement | null = null
  let held = false

  function release() {
    area?.style.removeProperty('border-bottom')
    if (held) sheet?.style.removeProperty('height') // some sheets set their own
    held = false
    if (area) observer.unobserve(area)
    area = sheet = null
  }

  function place() {
    const dialog = [...document.querySelectorAll<HTMLElement>('dialog[open]:not([data-leaving])')].at(-1)
    const next = (dialog ?? document).querySelector<HTMLElement>('[data-toast-area]')
    if (next !== area) {
      release()
      area = next
      sheet = next?.closest<HTMLElement>('[data-sheet]') ?? null
      if (area) observer.observe(area) // also tells when it leaves the page
    }
    toasts.removeAttribute('style')
    if (!area) return

    const box = area.getBoundingClientRect()
    const width = Math.min(24 * rem(), box.width - 4 * GAP)
    toasts.style.width = `${width}px` // first, since it decides the height
    const height = toasts.offsetHeight
    let { left, bottom } = box
    if (dialog && sheet) {
      // Where it will be once it has slid in.
      const [frame, now] = [dialog.getBoundingClientRect(), sheet.getBoundingClientRect()]
      const fromBottom = sheet.dataset.sheet === 'bottom'
      const top = fromBottom ? frame.bottom - sheet.offsetHeight : frame.top
      if (fromBottom && top - height >= 4 * rem()) {
        area.style.removeProperty('border-bottom')
        return
      }
      left += frame.right - sheet.offsetWidth - now.left
      bottom += top - now.top
      // Kept at its height, or the shorter area would push the sheet up.
      if (fromBottom && !sheet.style.height) {
        sheet.style.height = `${sheet.offsetHeight}px`
        held = true
      }
    }
    if (area.offsetHeight < height + 80) {
      area.style.removeProperty('border-bottom')
      return
    }
    area.style.borderBottom = `${height}px solid transparent`
    Object.assign(toasts.style, {
      top: 'auto',
      bottom: `${document.documentElement.clientHeight - bottom}px`,
      left: `${left + (box.width - width) / 2}px`,
      right: 'auto',
      margin: '0',
    })
  }

  const observer = new ResizeObserver(place)
  observer.observe(toasts)
  place()
  return () => {
    release()
    observer.disconnect()
    // The style stays, so the last one fades out where it is.
  }
}
