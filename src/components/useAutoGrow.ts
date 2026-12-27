import { useLayoutEffect, type RefObject } from 'react'

/** Keeps a text area as tall as its text. Give it a max height in its class. */
export function useAutoGrow(areaRef: RefObject<HTMLTextAreaElement | null>, text: string) {
  useLayoutEffect(() => {
    const element = areaRef.current
    if (!element) return
    const fit = () => {
      element.style.height = 'auto'
      element.style.height = `${element.scrollHeight}px`
    }
    fit()
    // Its lines wrap differently when the space around it changes.
    let width = element.clientWidth
    const observer = new ResizeObserver(() => {
      if (element.clientWidth === width) return
      width = element.clientWidth
      fit()
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [areaRef, text])
}
