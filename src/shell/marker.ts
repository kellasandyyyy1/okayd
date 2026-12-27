import { animate, motionValue, useReducedMotion, type MotionValue } from 'motion/react'
import { useEffect } from 'react'

type Place = { value: MotionValue<number>; goal: number }

// Where each menu's marker is. Kept outside React, because every page draws its
// own menu: this way the marker keeps sliding while one page replaces another.
const places = new Map<string, Place>()

function slide(place: Place, to: number, still: boolean) {
  if (place.goal === to) return
  place.goal = to
  if (still) place.value.jump(to)
  else animate(place.value, to, { type: 'spring', stiffness: 460, damping: 42 }) // settles without bouncing
}

/** The marker behind the open item, counted in items. go starts it at the tap, before the page is ready. */
export function useMarker(name: string, index: number) {
  const still = useReducedMotion() ?? false
  let place = places.get(name)
  if (!place) places.set(name, (place = { value: motionValue(Math.max(0, index)), goal: Math.max(0, index) }))
  const { value } = place

  useEffect(() => {
    if (index >= 0) slide(places.get(name)!, index, still)
  }, [name, index, still])

  return { value, go: (to: number) => slide(places.get(name)!, to, still) }
}
