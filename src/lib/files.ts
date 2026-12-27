// Same limits as the buckets in supabase/config.toml, which enforce them.
const MB = 1024 * 1024
export const MAX_WORK_BYTES = 50 * MB
export const MAX_QR_BYTES = 5 * MB
export const MAX_RECEIPT_BYTES = 5 * MB

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const PREVIEW_TYPES = ['video/mp4', 'video/webm', 'video/quicktime', ...IMAGE_TYPES, 'application/pdf']
export const RECEIPT_TYPES = [...IMAGE_TYPES, 'application/pdf']
export const FINAL_TYPES = [
  ...PREVIEW_TYPES,
  'image/tiff',
  'image/vnd.adobe.photoshop',
  'application/postscript',
  'application/zip',
  'application/x-zip-compressed',
]

// Browsers often don't know design file types, so go by extension.
const byExtension: Record<string, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  pdf: 'application/pdf',
  psd: 'image/vnd.adobe.photoshop',
  ai: 'application/postscript',
  eps: 'application/postscript',
  zip: 'application/zip',
}

export function extensionOf(file: File) {
  return file.name.split('.').pop()?.toLowerCase() ?? ''
}

export function typeOf(file: File) {
  return byExtension[extensionOf(file)] ?? file.type
}

/** For a file input's accept attribute. Computers go by extension, and phones by type, to offer photos and videos. */
export function acceptOf(types: string[]) {
  const extensions = Object.keys(byExtension).filter((extension) => types.includes(byExtension[extension]))
  return [...extensions.map((extension) => `.${extension}`), ...types].join(',')
}

/** "JPG, PNG or WEBP" */
function namesOf(types: string[]) {
  const names = [...new Set(types.map((type) => Object.keys(byExtension).find((extension) => byExtension[extension] === type)?.toUpperCase()).filter(Boolean))]
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}` : names[0]
}

export function checkFile(file: File, types: string[], maxBytes: number) {
  if (!types.includes(typeOf(file))) return `This file type isn’t supported. Use ${namesOf(types)}.`
  if (file.size > maxBytes) return `This file is ${formatSize(file.size)}. The limit is ${formatSize(maxBytes)}, so export a smaller one.`
  if (file.size === 0) return 'This file is empty. Choose another file.'
  return undefined
}

/** "12.3 of 48 MB" */
export function formatProgress(loaded: number, total: number) {
  const [size, unit] = formatSize(total).split(' ')
  const sent = loaded / (unit === 'MB' ? MB : 1024)
  return `${unit === 'MB' ? sent.toFixed(1) : Math.round(sent)} of ${size} ${unit}`
}

export function formatSize(bytes: number) {
  return bytes >= MB ? `${Number((bytes / MB).toFixed(1))} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}
