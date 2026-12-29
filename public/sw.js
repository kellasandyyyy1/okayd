// Push notifications for editors. It caches nothing on purpose: pages always come
// from the network, so nobody gets an old version and private files are never kept.

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

/** Open editor pages. The landing page or a client link in the same browser isn't one. */
const windows = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((page) => /^\/webapp(\/|$)/.test(new URL(page.url).pathname))

self.addEventListener('push', (event) => {
  const show = async () => {
    const { title, body, path, tag } = event.data.json()
    // The open app already says it, so this one stays quiet. It still has to show:
    // browsers take the permission away from sites that hide what they receive.
    const looking = (await windows()).some((page) => page.focused)
    // Someone writing several comments in a row makes one sound, and the count goes up.
    const [shown] = tag.endsWith(':comment') ? await self.registration.getNotifications({ tag }) : []
    const quiet = looking || (shown !== undefined && Date.now() - shown.data.at < 60_000)
    await self.registration.showNotification(title, {
      body,
      tag,
      renotify: !quiet,
      silent: quiet,
      icon: '/icon-192.png',
      badge: '/badge-96.png',
      data: { path, at: quiet && shown ? shown.data.at : Date.now() },
    })
  }
  event.waitUntil(show())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const open = async () => {
    const { path } = event.notification.data
    const pages = (await windows()).sort((a, b) => Number(b.focused) - Number(a.focused))
    for (const page of pages) {
      if (await goTo(page, path)) return page.focus()
    }
    return self.clients.openWindow(`/webapp${path}`)
  }
  event.waitUntil(open())
})

/** Asks a page to show the project. It says no, or nothing, if it's in the middle of something. */
function goTo(page, path) {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = ({ data }) => resolve(data === true)
    setTimeout(resolve, 500, false)
    page.postMessage({ type: 'open', path }, [port2])
  })
}
