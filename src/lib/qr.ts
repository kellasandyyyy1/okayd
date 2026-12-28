import type { QRCode } from 'jsqr'

/** cropped: only the code is left. kept: it was already just the code, or cutting it out wasn't safe. none: no code found. */
export type QrPicture = { file: File; result: 'cropped' | 'kept' | 'none' }

// The same picture gives the same file, so trying an upload again continues with it.
const done = new WeakMap<File, Promise<QrPicture>>()

/** Finds the QR code in a screenshot or photo and cuts out the rest. Never leaves this device. */
export function cropToQr(file: File) {
  let picture = done.get(file)
  if (!picture) {
    // Reading it is a bonus: whatever goes wrong, the picture they chose still works.
    picture = crop(file).catch((): QrPicture => ({ file, result: 'kept' }))
    done.set(file, picture)
  }
  return picture
}

type Box = { x: number; y: number; size: number }

const MARGIN = 4 // squares of the code that scanners need free around it
const SHARP = 480 // smaller ones are enlarged to at least this, so they stay crisp for clients

async function crop(file: File): Promise<QrPicture> {
  const { default: read } = await import('jsqr')
  const image = await createImageBitmap(file)
  try {
    const found = find(image, read)
    if (!found) return { file, result: 'none' }
    const { box, square, code, level } = found
    if (box.size + 2 * MARGIN * square >= 0.9 * Math.max(image.width, image.height)) return { file, result: 'kept' }

    const canvas = level ? cutClean(image, box, square) : cutPhoto(image, box, square)
    // It's where people send money, so it has to say exactly the same as before.
    if (find(canvas, read)?.code.data !== code.data) return { file, result: 'kept' }

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) return { file, result: 'kept' }
    return { file: new File([blob], 'qr-code.png', { type: 'image/png' }), result: 'cropped' }
  } finally {
    image.close()
  }
}

type Read = typeof import('jsqr').default

function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  return { canvas, draw: canvas.getContext('2d', { willReadFrequently: true })! }
}

function scan(source: HTMLCanvasElement, read: Read) {
  const { data } = source.getContext('2d')!.getImageData(0, 0, source.width, source.height)
  return read(data, source.width, source.height)
}

/** Tries a few sizes, since a code that's too large or too small in the picture is hard to spot. */
function find(image: ImageBitmap | HTMLCanvasElement, read: Read) {
  const longest = Math.max(image.width, image.height)
  const tried = new Set<number>()
  for (const target of [1200, 700, 2000, 450]) {
    const scale = Math.min(1, target / longest)
    if (tried.has(scale)) continue
    tried.add(scale)
    const { canvas, draw } = canvasOf(image.width * scale, image.height * scale)
    draw.fillStyle = '#fff' // behind see-through pictures
    draw.fillRect(0, 0, canvas.width, canvas.height)
    draw.drawImage(image, 0, 0, canvas.width, canvas.height)
    const code = scan(canvas, read)
    if (code?.data) return { code, ...measure(code, scale) }
  }
}

function measure({ location, version }: QRCode, scale: number) {
  const corners = [location.topLeftCorner, location.topRightCorner, location.bottomRightCorner, location.bottomLeftCorner]
  const xs = corners.map(({ x }) => x / scale)
  const ys = corners.map(({ y }) => y / scale)
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const size = Math.max(right - left, bottom - top)
  const box: Box = { x: (left + right - size) / 2, y: (top + bottom - size) / 2, size }
  // Screenshots are straight. In a photo the corners don't line up.
  const [a, b, c, d] = corners.map(({ x, y }) => ({ x: x / scale, y: y / scale }))
  const off = Math.max(Math.abs(a.y - b.y), Math.abs(c.y - d.y), Math.abs(a.x - d.x), Math.abs(b.x - c.x))
  return { box, square: size / (17 + 4 * version), level: off < size * 0.02 }
}

/** Straight: the code itself on a fresh margin, without the words and lines that were close to it. */
function cutClean(image: ImageBitmap, { x, y, size }: Box, square: number) {
  const edge = square // just past the code, in case it was measured a little small
  const inner = size + 2 * edge
  const grow = Math.max(1, Math.ceil(SHARP / (size + 2 * MARGIN * square)))
  const margin = MARGIN * square * grow
  const { canvas, draw } = canvasOf(size * grow + 2 * margin, size * grow + 2 * margin)
  draw.fillStyle = background(image, { x, y, size }, square)
  draw.fillRect(0, 0, canvas.width, canvas.height)
  draw.imageSmoothingEnabled = false
  draw.drawImage(image, x - edge, y - edge, inner, inner, margin - edge * grow, margin - edge * grow, inner * grow, inner * grow)
  return canvas
}

/** Tilted: what's really around it, as a fresh margin would cut through the picture. */
function cutPhoto(image: ImageBitmap, { x, y, size }: Box, square: number) {
  const margin = MARGIN * square
  const full = size + 2 * margin
  const grow = Math.max(1, SHARP / full)
  const { canvas, draw } = canvasOf(full * grow, full * grow)
  draw.fillStyle = '#fff'
  draw.fillRect(0, 0, canvas.width, canvas.height)
  draw.drawImage(image, x - margin, y - margin, full, full, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** The color right around the code: the middle one of a few spots, so a stray line doesn't count. */
function background(image: ImageBitmap, { x, y, size }: Box, square: number) {
  const { draw } = canvasOf(1, 1)
  const out = square * 0.7
  const spots = [0.2, 0.4, 0.6, 0.8].flatMap((part) => [
    [x + size * part, y - out],
    [x + size * part, y + size + out],
    [x - out, y + size * part],
    [x + size + out, y + size * part],
  ])
  const colors = spots
    .filter(([left, top]) => left >= 0 && top >= 0 && left < image.width && top < image.height)
    .map(([left, top]) => {
      draw.fillStyle = '#fff'
      draw.fillRect(0, 0, 1, 1)
      draw.drawImage(image, Math.floor(left), Math.floor(top), 1, 1, 0, 0, 1, 1)
      const [red, green, blue] = draw.getImageData(0, 0, 1, 1).data
      return { red, green, blue, light: red + green + blue }
    })
    .sort((one, other) => one.light - other.light)
  if (colors.length === 0) return '#fff'
  const { red, green, blue } = colors[Math.floor(colors.length / 2)]
  return `rgb(${red} ${green} ${blue})`
}
