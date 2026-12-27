const MAX_EDGE = 1920

/** Returns a smaller JPEG with the text repeated across it. The original never leaves the device. */
export async function watermark(file: File, text: string): Promise<File> {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error('This image can’t be opened. Export it again as JPG or PNG.')
  })
  const scale = Math.min(1, MAX_EDGE / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff' // behind transparent PNGs
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()

  const size = Math.max(14, Math.round(Math.min(canvas.width, canvas.height) / 18))
  await document.fonts.load(`600 ${size}px "Geist Variable"`)
  context.font = `600 ${size}px "Geist Variable", sans-serif`
  context.textBaseline = 'middle'
  context.lineWidth = Math.max(1, size / 14)
  // White with a dark edge shows on both light and dark artwork.
  context.fillStyle = 'rgb(255 255 255 / 0.38)'
  context.strokeStyle = 'rgb(0 0 0 / 0.28)'

  const stepX = context.measureText(text).width + size * 3
  const stepY = size * 4
  const reach = Math.hypot(canvas.width, canvas.height) / 2 + stepX
  context.translate(canvas.width / 2, canvas.height / 2)
  context.rotate(-Math.PI / 6)
  for (let y = -reach, row = 0; y < reach; y += stepY, row++) {
    for (let x = -reach - (row % 2) * (stepX / 2); x < reach; x += stepX) {
      context.strokeText(text, x, y)
      context.fillText(text, x, y)
    }
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
  if (!blob) throw new Error('This image is too large to watermark. Export a smaller one.')
  return new File([blob], 'preview.jpg', { type: 'image/jpeg' })
}
