// The browser's side of notifications: the real src/lib/push.ts and public/sw.js, with
// small stand-ins for what a browser provides. No browser or network is needed.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
import vm from 'node:vm'
import { createServer, type ViteDevServer } from 'vite'

const MARIA = '00000000-0000-4000-8000-000000000001'
const OTHER = '00000000-0000-4000-8000-000000000002'
const PROJECT = '/projects/00000000-0000-4000-8000-0000000000aa'

let vite: ViteDevServer
let push: typeof import('../src/lib/push.ts')
let messages: typeof import('../src/lib/messages.ts')

let permission: NotificationPermission
let answer: NotificationPermission
let asked: number
let subscription: any
let made: number
let registers: boolean // whether sw.js can be loaded
let requests: string[]
let offline: boolean
const saved = new Map<string, string>()

const define = (name: string, value: unknown) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
const worker = {
  pushManager: {
    getSubscription: async () => subscription,
    subscribe: async () => {
      if (permission !== 'granted') throw new Error('not allowed')
      const endpoint = `https://fcm.googleapis.com/fcm/send/${++made}`
      return (subscription = {
        endpoint,
        toJSON: () => ({ endpoint, keys: { p256dh: 'p', auth: 'a' } }),
        unsubscribe: async () => ((subscription = null), true),
      })
    },
  },
}
/** What this browser can do. Reset before each test. */
function capable({ push: can = true, userAgent = 'Chrome', standalone = false } = {}) {
  define('navigator', {
    userAgent,
    maxTouchPoints: 0,
    ...(can && {
      serviceWorker: {
        register: async () => { if (!registers) throw new TypeError('Failed to fetch'); return worker },
        getRegistration: async () => worker,
        get ready() { return registers ? Promise.resolve(worker) : new Promise(() => {}) },
      },
    }),
  })
  define('matchMedia', () => ({ matches: standalone, addEventListener() {} }))
  define('window', can ? { PushManager: {}, Notification: {} } : {})
}

before(async () => {
  process.env.VITE_SUPABASE_URL = 'https://okayd.test'
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'test'
  define('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
    removeItem: (key: string) => void saved.delete(key),
  })
  define('Notification', {
    get permission() { return permission },
    requestPermission: async () => (asked++, (permission = answer)),
  })
  define('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    if (offline) throw new TypeError('Failed to fetch')
    const url = decodeURIComponent(String(input instanceof Request ? input.url : input)).replace('https://okayd.test', '')
    requests.push(`${init?.method ?? 'GET'} ${url}`)
    return Response.json(url.includes('push-key') ? { key: 'k' } : url.startsWith('/rest/v1/push_devices?select') ? [{ id: 1 }] : null)
  })
  capable()
  vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } })
  push = (await vite.ssrLoadModule('/src/lib/push.ts')) as typeof push
  messages = (await vite.ssrLoadModule('/src/lib/messages.ts')) as typeof messages
})
after(() => vite.close())
beforeEach(() => {
  permission = 'default'
  answer = 'granted'
  asked = made = 0
  subscription = null
  registers = true
  offline = false
  requests = []
  saved.clear()
  capable()
})

const changed = () => requests.filter((line) => /push_device/.test(line) && !line.startsWith('GET'))

test('nothing is asked or subscribed until the button is tapped', async () => {
  await push.startPush(MARIA)
  assert.deepEqual([asked, made, push.readPush(MARIA)], [0, 0, 'off'])
})

test('allow: subscribes, saves the device and shows as on, for this editor only', async () => {
  assert.equal(await push.turnOnPush(MARIA), true)
  assert.deepEqual([asked, made, push.readPush(MARIA), push.readPush(OTHER)], [1, 1, 'on', 'off'])
  assert.deepEqual(changed(), ['POST /rest/v1/rpc/add_push_device'])
})

test('deny and dismiss: nothing is saved, and only dismiss can be asked again', async () => {
  answer = 'default'
  assert.equal(await push.turnOnPush(MARIA), false)
  assert.equal(push.readPush(MARIA), 'off')
  answer = 'denied'
  assert.equal(await push.turnOnPush(MARIA), false)
  assert.equal(push.readPush(MARIA), 'blocked')
  assert.deepEqual([made, changed()], [0, []])
})

test('unsupported browsers, and iPhones before and after installing', () => {
  const iPhone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)'
  capable({ push: false })
  assert.equal(push.readPush(MARIA), 'unsupported')
  capable({ push: false, userAgent: iPhone })
  assert.equal(push.readPush(MARIA), 'install')
  capable({ userAgent: iPhone, standalone: true })
  assert.equal(push.readPush(MARIA), 'off')
})

test('a worker that cannot load is an error, not an endless wait', async () => {
  registers = false
  await assert.rejects(push.turnOnPush(MARIA), /Failed to fetch/)
  assert.equal(push.readPush(MARIA), 'off')
})

test('a device the server forgot is added again without asking', async () => {
  await push.turnOnPush(MARIA)
  subscription = null
  await push.startPush(MARIA)
  assert.deepEqual([asked, made], [1, 2])
})

test('turning off and signing out remove this device here and on the server', async () => {
  await push.turnOnPush(MARIA)
  await push.turnOffPush()
  assert.deepEqual([subscription, push.readPush(MARIA)], [null, 'off'])
  assert.equal(changed().at(-1), 'DELETE /rest/v1/push_devices?endpoint=eq.https://fcm.googleapis.com/fcm/send/1')

  await push.turnOnPush(MARIA)
  await push.forgetOnServer('this') // what signOut does first
  assert.equal(changed().at(-1), 'DELETE /rest/v1/push_devices?endpoint=eq.https://fcm.googleapis.com/fcm/send/2')
  await push.forgetThisDevice() // what losing the session does
  assert.deepEqual([subscription, push.readPush(MARIA)], [null, 'off'])
})

test('signing out offline still stops this device', async () => {
  await push.turnOnPush(MARIA)
  offline = true
  await push.forgetOnServer('this')
  await push.forgetThisDevice()
  assert.equal(subscription, null)
})

test('a new password removes the other devices, and keeps this one', async () => {
  await push.turnOnPush(MARIA)
  await push.forgetOnServer('others')
  assert.equal(changed().at(-1), 'DELETE /rest/v1/push_devices?endpoint=neq.https://fcm.googleapis.com/fcm/send/1')
})

test('when someone else signs in here, the last editor\'s notifications stop', async () => {
  await push.turnOnPush(MARIA)
  await push.startPush(OTHER)
  assert.deepEqual([subscription, push.readPush(OTHER), push.readPush(MARIA)], [null, 'off', 'off'])
})

// The service worker ------------------------------------------------------------------

type Page = { url: string; focused: boolean; takes?: boolean }

function serviceWorker(pages: Page[], tag = 'x') {
  const on: Record<string, (event: any) => void> = {}
  const shown: any[] = []
  const did: string[] = []
  const clients = {
    claim() {},
    openWindow: async (path: string) => void did.push(`new window ${path}`),
    matchAll: async () =>
      pages.map((page) => ({
        ...page,
        focus: async () => void did.push(`focus ${page.url}`),
        postMessage: ({ path }: { path: string }, [port]: MessagePort[]) => {
          if (page.takes === undefined) return port.close() // no okayd editor page is listening there
          if (page.takes) did.push(`show ${path}`)
          port.postMessage(page.takes)
          port.close()
        },
      })),
  }
  const self = { addEventListener: (name: string, run: any) => (on[name] = run), skipWaiting() {}, clients, registration: { showNotification: async (title: string, options: any) => void shown.push({ title, ...options }), getNotifications: async ({ tag }: { tag: string }) => shown.filter((one) => one.tag === tag).slice(-1) } }
  vm.runInNewContext(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), { self, MessageChannel, setTimeout, URL, Date })
  const fire = async (name: string, event: object) => {
    let work: unknown
    on[name]({ ...event, waitUntil: (promise: unknown) => (work = promise) })
    await work
  }
  const message = { title: 'Ana approved the brief', body: 'Reel', path: PROJECT, tag }
  return {
    shown,
    did,
    receive: () => fire('push', { data: { json: () => message } }),
    tap: () => fire('notificationclick', { notification: { close: () => did.push('close'), data: { path: PROJECT } } }),
  }
}
const app = 'https://okayd.test/webapp/payments'

test('a push always shows, and is only quiet while the app is being looked at', async () => {
  const silent = async (pages: Page[]) => {
    const worker = serviceWorker(pages)
    await worker.receive()
    assert.equal(worker.shown.length, 1)
    return worker.shown[0].silent
  }
  assert.equal(await silent([]), false)
  assert.equal(await silent([{ url: app, focused: false }]), false)
  assert.equal(await silent([{ url: app, focused: true }]), true)
  assert.equal(await silent([{ url: 'https://okayd.test/c#token', focused: true }]), false) // a client link, not the app
  assert.equal(await silent([{ url: 'https://okayd.test/', focused: true }]), false) // the landing page
})

test('comments in a row make one sound, then are heard again after a minute', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 })
  const worker = serviceWorker([], 'project:comment')
  for (const wait of [0, 40_000, 40_000]) {
    t.mock.timers.tick(wait)
    await worker.receive()
  }
  assert.deepEqual(worker.shown.map(({ silent }) => silent), [false, true, false])
})

test('a tap opens the exact project, app open or closed', async () => {
  const after = async (pages: Page[]) => {
    const worker = serviceWorker(pages)
    await worker.tap()
    return worker.did
  }
  assert.deepEqual(await after([]), ['close', `new window /webapp${PROJECT}`])
  assert.deepEqual(await after([{ url: app, focused: false, takes: true }]), ['close', `show ${PROJECT}`, `focus ${app}`])
  assert.deepEqual(await after([{ url: app, focused: true, takes: false }]), ['close', `new window /webapp${PROJECT}`]) // busy with a sheet
  assert.deepEqual(await after([{ url: 'https://okayd.test/webapp/signin', focused: true }]), ['close', `new window /webapp${PROJECT}`])
})

test('"Copy message" says the right thing at every step, without amounts', () => {
  const version = { id: 'v2', number: 2, final_path: 'x' }
  const say = (status: string, more = {}) =>
    messages.clientMessage({ client_name: 'Ana', title: 'Reel', status, versions: [version], change_requests: [], payments: [], approved_version_id: 'v2', ...more } as any)
  const change = (state: string) => ({ change_requests: [{ state, fee: 777 }] })
  const table: [ReturnType<typeof say>, string | undefined, RegExp][] = [
    [say('brief_sent'), 'brief_ready', /the brief for “Reel” is ready/],
    [say('brief_approved'), undefined, /your private link to “Reel”/],
    [say('in_review'), 'preview_ready', /version 2 of “Reel” is ready to preview/],
    [say('in_review', change('fee_offered')), 'addon_fee', /has an add-on fee/],
    [say('in_review', change('needs_fee')), undefined, /your private link/],
    [say('approved'), undefined, /your private link/],
    [say('approved', { payments: [{ state: 'rejected', reference: 'REF1', reject_reason: 'No' }] }), 'payment_not_received', /couldn’t find your payment/],
    [say('payment_sent'), undefined, /your private link/],
    [say('paid'), 'payment_confirmed', /is confirmed.*download the final file/],
    [say('paid', { versions: [{ ...version, final_path: null }] }), 'payment_confirmed', /let you know when the final file/],
  ]
  for (const [{ kind, text }, expected, words] of table) {
    assert.equal(kind, expected)
    assert.match(text, words)
    assert.doesNotMatch(text, /777|REF1|₱/)
  }
})
