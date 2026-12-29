// Runs the real pages on made-up data. Everything that could reach the live
// project, or what this browser remembers about it, is replaced first.
import { all, asClient, EMAIL, matches, notifications, profile, sampleFile, USER } from './data'
import { screens, type Screen, type Step } from './screens'

const host = new URL(import.meta.env.VITE_SUPABASE_URL!).host
const isLive = (address: unknown) => new URL(String(address), location.href).host === host
const sampleUser = { id: USER, email: EMAIL, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' }
const REFUSED = { code: 'sample_only', error_code: 'sample_only', error: 'sample_only', message: 'sample_only' }

export function install(id: string) {
  const screen = screens.find((item) => item.id === id)
  if (!screen) throw new Error(`No sample called ${id}`)
  separateStorage(screen)
  replaceNetwork(screen)
  replacePush()

  // Signed links would point at the live project's files.
  // Not awaited: that module is waiting for this one.
  void import('../lib/supabase').then(({ supabase }) => {
    Object.getPrototypeOf(supabase.storage.from('previews')).createSignedUrl = async (path: string, _seconds: number, options?: { download?: string }) =>
      options?.download ? { data: null, error: REFUSED } : { data: { signedUrl: sampleFile(path) }, error: null }
  })

  void follow(screen.steps ?? [])
}

function replace(target: object, name: string, value: unknown) {
  Object.defineProperty(target, name, { value, configurable: true, writable: true })
  if ((target as Record<string, unknown>)[name] !== value) throw new Error(`The sample couldn’t replace ${name}`)
}

class Memory {
  #items = new Map<string, string>()
  get length() {
    return this.#items.size
  }
  key(index: number) {
    return [...this.#items.keys()][index] ?? null
  }
  getItem(key: string) {
    return this.#items.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.#items.set(key, String(value))
  }
  removeItem(key: string) {
    this.#items.delete(key)
  }
  clear() {
    this.#items.clear()
  }
}

function sampleSession() {
  const expires = Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60
  const part = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '')
  return {
    access_token: `${part({ alg: 'none' })}.${part({ sub: USER, exp: expires, role: 'authenticated' })}.sample`,
    refresh_token: 'sample',
    token_type: 'bearer',
    expires_in: 2592000,
    expires_at: expires,
    user: sampleUser,
  }
}

function separateStorage({ signedOut }: Screen) {
  const memory = new Memory()
  memory.setItem('okayd-theme', document.documentElement.dataset.theme!)
  if (!signedOut) {
    memory.setItem(`sb-${host.split('.')[0]}-auth-token`, JSON.stringify(sampleSession()))
  }
  replace(window, 'localStorage', memory)
  replace(window, 'sessionStorage', new Memory())
  // Otherwise the sample sign-in would be announced to okayd's other tabs.
  replace(window, 'BroadcastChannel', undefined)
}

function replaceNetwork(screen: Screen) {
  const realFetch = window.fetch.bind(window)
  replace(window, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : undefined
    const address = request?.url ?? String(input)
    if (!isLive(address)) return realFetch(input, init)
    const headers = new Headers(init?.headers ?? request?.headers)
    return answer(screen, new URL(address), init?.method ?? request?.method ?? 'GET', headers, init?.body)
  })

  const RealSocket = window.WebSocket
  replace(
    window,
    'WebSocket',
    new Proxy(RealSocket, {
      // Never connects, so nothing live arrives.
      construct: (Socket, [address, ...rest]) => (isLive(String(address).replace(/^ws/, 'http')) ? Object.assign(new EventTarget(), { readyState: 0, send() {}, close() {} }) : new Socket(address, ...rest)),
    }),
  )

  replace(
    window,
    'XMLHttpRequest',
    class extends XMLHttpRequest {
      #sample = false
      open(method: string, address: string | URL) {
        this.#sample = isLive(address)
        if (!this.#sample) super.open(method, address)
      }
      setRequestHeader(name: string, value: string) {
        if (!this.#sample) super.setRequestHeader(name, value)
      }
      send(body?: Document | XMLHttpRequestBodyInit | null) {
        if (!this.#sample) return super.send(body)
        setTimeout(() => this.onload?.(new ProgressEvent('load')), 400)
      }
      get status() {
        return this.#sample ? 400 : super.status
      }
      get response() {
        return this.#sample ? REFUSED : super.response
      }
    },
  )
}

const json = (body: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

async function answer({ answers }: Screen, { pathname, searchParams }: URL, method: string, headers: Headers, body: unknown) {
  const [, service, , ...rest] = pathname.split('/')
  const name = rest.join('/')
  const sent = typeof body === 'string' ? JSON.parse(body) : {}
  const reading = method === 'GET' || sent.action === 'view'
  if (reading && answers === 'slow') return new Promise<Response>(() => {})
  if (reading && answers === 'error') return json({ message: 'sample' }, 400)

  if (service === 'auth') {
    if (name === 'signup') return json({ id: USER, email: sent.email, aud: 'authenticated', identities: [{}], created_at: '2026-01-01T00:00:00Z' })
    if (name === 'recover' || name === 'resend') return json({})
    // Any code works here, to show the steps after it.
    if (name === 'verify') return json(sampleSession())
    if (name === 'user') return json(sampleUser)
    if (name === 'logout') return json(null, 204)
  }
  if (service === 'functions' && name === 'client' && sent.action === 'view') {
    const found = all.find((project) => project.id === sent.token)
    return found ? json(asClient(found)) : json({ error: 'not_found' }, 404)
  }
  if (service === 'functions' && name === 'client' && sent.action === 'receipt') return json({ url: sampleFile('receipt.png'), pdf: false })
  if (service === 'rest') {
    if (name === 'rpc/get_client_link' || name === 'rpc/create_client_link') return json('0123456789abcdef'.repeat(4))
    if (method === 'GET') {
      const id = searchParams.get('id')?.replace('eq.', '')
      const rows: unknown[] = { projects: id ? all.filter((project) => project.id === id) : all, notifications, payments: matches, profiles: [profile] }[name] ?? []
      const shown = answers === 'empty' && name !== 'profiles' ? [] : rows
      return json(headers.get('accept')?.includes('pgrst.object') ? shown[0] : shown)
    }
    // Small switches the page already shows as changed.
    const small = name === 'notifications' || (name === 'comments' && 'resolved_at' in sent) || (name === 'profiles' && 'muted' in sent)
    if (method === 'PATCH' && small) return json(null, 204)
  }
  return json(REFUSED, 400)
}

function replacePush() {
  const worker = { pushManager: { getSubscription: async () => null, subscribe: () => Promise.reject({ code: 'sample_only' }) } }
  replace(navigator, 'serviceWorker', { register: async () => worker, getRegistration: async () => worker, ready: Promise.resolve(worker), addEventListener() {}, removeEventListener() {} })
  replace(window, 'Notification', { permission: 'default', requestPermission: async () => 'granted' })
}

async function follow(steps: Step[]) {
  for (const step of steps) {
    if ('press' in step) {
      await until(() => document.querySelector('main'))
      await wait(300) // until the page listens for keys
      window.dispatchEvent(new KeyboardEvent('keydown', { key: step.press, ctrlKey: true, bubbles: true }))
    } else if ('click' in step) {
      const button = await until(() => [...(document.querySelector('dialog[open]') ?? document).querySelectorAll<HTMLElement>('button')].find((item) => (item.ariaLabel ?? item.textContent)?.trim().replace(/, \d+ new$/, '') === step.click && item.checkVisibility()))
      button?.click()
    } else {
      const [label, value] = step.fill
      const field = await until(() => [...document.querySelectorAll('label')].find((item) => item.textContent?.trim() === label)?.control as HTMLInputElement | null | undefined)
      if (!field) return
      // The way typing does it, so React notices.
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, value)
      field.dispatchEvent(new Event('input', { bubbles: true }))
    }
    await wait(60)
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function until<T>(find: () => T | null | undefined) {
  for (let tries = 0; tries < 200; tries++) {
    const found = find()
    if (found) return found
    await wait(50)
  }
}
