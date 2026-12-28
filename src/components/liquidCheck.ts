/**
 * The shapes of the paid check at any moment, in seconds. Drops melt into a
 * bead, which swells into a coin that wobbles from each hit, then the tick springs
 * out. Real outlines instead of a blur filter, so it's sharp on every screen.
 * Drawn around 0,0 in a 100 by 100 box.
 */
type Point = readonly [x: number, y: number]

const COIN = 36
const HALO = 45
const MELT = 19 // how close two shapes get before they reach for each other
const GROW = 0.5
const TICK = 1
export const SECONDS = 2.8

const DROPS = [
  { angle: -2.3, from: 0, size: 6.5 },
  { angle: 0.35, from: 0.07, size: 5 },
  { angle: 2.05, from: 0.14, size: 7.5 },
  { angle: -0.95, from: 0.22, size: 4.5 },
]
const TRAVEL = 0.64

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const ease = (value: number) => 1 - (1 - clamp(value)) ** 3
const at = ([x, y]: Point, angle: number, length: number): Point => [x + Math.cos(angle) * length, y + Math.sin(angle) * length]
const mix = (a: Point, b: Point, part: number): Point => [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part]
const text = ([x, y]: Point) => `${x.toFixed(2)} ${y.toFixed(2)}`

/** From 0 to 1 and a little past it, like something elastic. */
function spring(time: number, speed: number, damping: number) {
  if (time <= 0) return 0
  return 1 - Math.exp(-damping * time) * (Math.cos(speed * time) + (damping / speed) * Math.sin(speed * time))
}

// What makes the coin wobble: each drop as it lands, then the tick's long stroke.
const hits = [...DROPS.map(({ angle, from, size }) => ({ angle, time: from + TRAVEL * 0.8, force: size / 70 })), { angle: -0.82, time: TICK + 0.2, force: 0.045 }]

/** How far the coin is pushed out in each direction right now. Worked out once per frame, as there are thousands of points. */
function wobble(time: number) {
  let [c2, s2, c3, s3] = [0, 0, 0, 0]
  for (const { angle, time: start, force } of hits) {
    const since = time - start
    if (since <= 0) continue
    const left = force * Math.exp(-4 * since)
    const oval = left * Math.sin(13 * since)
    const corners = 0.2 * left * Math.sin(19 * since)
    c2 += oval * Math.cos(2 * angle)
    s2 += oval * Math.sin(2 * angle)
    c3 += corners * Math.cos(3 * angle)
    s3 += corners * Math.sin(3 * angle)
  }
  /** x and y of a direction, one long. */
  return (x: number, y: number) => c2 * (x * x - y * y) + s2 * 2 * x * y + c3 * x * (4 * x * x - 3) + s3 * y * (3 - 4 * y * y)
}
type Wobble = ReturnType<typeof wobble>

/** The coin by itself. */
function alone(radius: number, push: Wobble) {
  const points = Array.from({ length: 120 }, (_, index) => {
    const angle = (index / 120) * Math.PI * 2
    return text(at([0, 0], angle, radius * (1 + push(Math.cos(angle), Math.sin(angle)))))
  })
  return `M${points.join('L')}Z`
}

/** How far a point is from the edge of everything together. Near each other, shapes melt into one. */
function surface(x: number, y: number, radius: number, push: Wobble, drops: { center: Point; size: number }[]) {
  const length = Math.sqrt(x * x + y * y) || 1e-6
  let edge = length - radius * (1 + push(x / length, y / length))
  for (const { center, size } of drops) {
    const other = Math.sqrt((x - center[0]) ** 2 + (y - center[1]) ** 2) - size
    const near = Math.max(0, 1 - Math.abs(edge - other) / MELT)
    edge = Math.min(edge, other) - (near * near * MELT) / 4
  }
  return edge
}

// The box is cut into small squares, and the line runs through the ones the edge crosses.
const STEP = 2.5
const SIDE = 48 // squares across, so it reaches from -60 to 60

function melted(radius: number, push: Wobble, drops: { center: Point; size: number }[]) {
  const row = SIDE + 1
  const place = (index: number) => (index - SIDE / 2) * STEP
  const field = new Float64Array(row * row)
  for (let y = 0; y < row; y++) for (let x = 0; x < row; x++) field[y * row + x] = surface(place(x), place(y), radius, push, drops)

  // Each crossed side of a square is one point, and leads to the next with the inside kept on the same hand.
  const points = new Map<number, Point>()
  const next = new Map<number, number>()
  const cross = (from: number, to: number) => {
    const low = Math.min(from, to)
    const high = Math.max(from, to)
    const key = low * 2 + (high - low === 1 ? 0 : 1)
    if (!points.has(key)) {
      const part = field[low] / (field[low] - field[high])
      points.set(key, mix([place(low % row), place(Math.floor(low / row))], [place(high % row), place(Math.floor(high / row))], part))
    }
    return key
  }
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const corner = y * row + x
      const around = [corner, corner + 1, corner + row + 1, corner + row]
      const entries: number[] = []
      const exits: number[] = []
      for (let side = 0; side < 4; side++) {
        const from = around[side]
        const to = around[(side + 1) % 4]
        if (field[from] < 0 === field[to] < 0) continue
        ;(field[from] < 0 ? exits : entries).push(cross(from, to))
      }
      exits.forEach((key, index) => next.set(key, entries[index]))
    }
  }

  let path = ''
  while (next.size > 0) {
    const line: string[] = []
    let key = next.keys().next().value
    while (key !== undefined && next.has(key)) {
      line.push(text(points.get(key)!))
      const following: number = next.get(key)!
      next.delete(key)
      key = following
    }
    path += `M${line.join('L')}Z`
  }
  return path
}

const circle = ([x, y]: Point, r: number) => (r < 0.05 ? '' : `M${text([x - r, y])}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(r * 2).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-r * 2).toFixed(2)} 0Z`)

const START: Point = [-14.5, 1]
const BEND: Point = [-4.5, 11]
const END: Point = [15, -10]

export function liquidCheck(time: number) {
  const bead = 8 * spring(time - 0.08, 11, 9)
  const radius = bead + (COIN - 8) * spring(time - GROW, 10.5, 6.2)

  const drops = DROPS.map(({ angle, from, size }) => {
    const way = clamp((time - from) / TRAVEL)
    // Slow to leave, then pulled in, turning slightly on the way.
    const center = at([0, 0], angle + 0.5 * way ** 2, 43 * (1 - way ** 2.6))
    return { center, size: size * ease((time - from) / 0.2), gone: time <= from || way >= 1 }
  }).filter(({ gone }) => !gone)

  const written = time - TICK
  const bend = mix(START, BEND, ease(written / 0.2))
  const tip = mix(bend, END, spring(written - 0.13, 13, 7))
  const push = wobble(time)
  return {
    halo: circle([0, 0], HALO * spring(time - 0.78, 8, 5.5)),
    // Once it's calm, a true circle.
    coin: time >= SECONDS ? circle([0, 0], COIN) : drops.length ? melted(radius, push, drops) : alone(radius, push),
    tick: written <= 0 ? '' : `M${text(START)}L${text(bend)}L${text(tip)}`,
    /** Fat while it's still a drop, thinner as it stretches. */
    pen: (6.2 * ease(written / 0.12) + 3 * clamp(written / 0.1) * (1 - ease(written / 0.6))).toFixed(2),
  }
}
