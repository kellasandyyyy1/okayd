/** The address of Drive's own player for a shared file, or undefined when it isn't a link to one file. */
export function drivePreview(text: string) {
  let link: URL
  try {
    link = new URL(/^https?:\/\//i.test(text.trim()) ? text.trim() : `https://${text.trim()}`)
  } catch {
    return undefined
  }
  if (link.hostname !== 'drive.google.com' && link.hostname !== 'docs.google.com') return undefined
  // /file/d/ID/view, also with /u/0/ for people with several accounts, or the older open?id=ID and uc?id=ID.
  const id = link.pathname.match(/^\/(?:a\/[^/]+\/)?file\/(?:u\/\d+\/)?d\/([^/]+)/)?.[1] ?? (/^\/(?:u\/\d+\/)?(?:open|uc)$/.test(link.pathname) ? link.searchParams.get('id') : undefined)
  if (!id || !/^[A-Za-z0-9_-]{20,100}$/.test(id)) return undefined
  const key = link.searchParams.get('resourcekey') // some older files don't open without it
  return `https://drive.google.com/file/d/${id}/preview${key && /^[A-Za-z0-9_-]{1,60}$/.test(key) ? `?resourcekey=${key}` : ''}`
}

/** Why a link can't be used, in words. */
export function driveError(text: string) {
  if (!text.trim()) return 'Paste the Google Drive link to your preview.'
  if (drivePreview(text)) return undefined
  if (/drive\.google\.com\/.*folders\//i.test(text)) return 'This link opens a folder. Open the file itself, then copy its link.'
  if (/docs\.google\.com/i.test(text)) return 'Docs, Sheets and Slides don’t work here. Use a video, image or PDF in Drive.'
  return 'This isn’t a link to a file in Google Drive. In Drive, open the file, tap Share, then Copy link.'
}
