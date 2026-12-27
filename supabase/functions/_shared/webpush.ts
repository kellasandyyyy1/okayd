// Web Push with the platform's own crypto: message encryption (RFC 8291) and the
// signature that tells push services who is sending (VAPID, RFC 8292).

export type Device = { endpoint: string; p256dh: string; auth: string }
/** Both base64url: the raw public point, and the private number. */
export type Keys = { public_key: string; private_key: string }
type Bytes = Uint8Array<ArrayBuffer>

const P256 = { name: 'ECDH', namedCurve: 'P-256' }
const SIGN = { name: 'ECDSA', namedCurve: 'P-256' }
const TTL_SECONDS = 3 * 24 * 60 * 60 // a phone that's off for the weekend still hears about it

/** Push services only. The address comes from a browser, so it can't be trusted to be one. */
export const PUSH_ENDPOINT = /^https:\/\/(fcm\.googleapis\.com|([a-z0-9-]+\.)+(push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com))\//

export async function createKeys(): Promise<Keys> {
  const pair = await crypto.subtle.generateKey(SIGN, true, ['sign', 'verify'])
  const { d } = await crypto.subtle.exportKey('jwk', pair.privateKey)
  return { public_key: encode(await crypto.subtle.exportKey('raw', pair.publicKey)), private_key: d! }
}

export class PushRefused extends Error {
  status: number
  constructor(status: number) {
    super(`Push service answered ${status}`)
    this.status = status
  }
}

/** 'gone' means the browser dropped this device, so it can be forgotten. */
export async function send(device: Device, message: unknown, keys: Keys, subject: string, request: typeof fetch): Promise<'sent' | 'gone'> {
  if (!PUSH_ENDPOINT.test(device.endpoint)) return 'gone'
  const response = await request(device.endpoint, {
    method: 'POST',
    headers: {
      authorization: `vapid t=${await sign(new URL(device.endpoint).origin, subject, keys)}, k=${keys.public_key}`,
      'content-encoding': 'aes128gcm',
      'content-type': 'application/octet-stream',
      ttl: String(TTL_SECONDS),
      urgency: 'high',
    },
    body: await encrypt(JSON.stringify(message), device),
    redirect: 'manual',
    signal: AbortSignal.timeout(10_000),
  })
  await response.body?.cancel()
  if (response.status === 404 || response.status === 410) return 'gone'
  if (!response.ok) throw new PushRefused(response.status)
  return 'sent'
}

/** once: fixed salt and key pair, only for checking against the example in the RFC. */
export async function encrypt(message: string, device: Pick<Device, 'p256dh' | 'auth'>, once?: { salt: Bytes; pair: CryptoKeyPair }): Promise<Bytes> {
  const salt = once?.salt ?? crypto.getRandomValues(new Uint8Array(16))
  const pair = once?.pair ?? (await crypto.subtle.generateKey(P256, false, ['deriveBits']))
  const theirs = decode(device.p256dh)
  const ours = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))
  const shared = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, P256, false, []) },
    pair.privateKey,
    256,
  )
  const secret = await derive(decode(device.auth), shared, join(utf8('WebPush: info\0'), theirs, ours), 32)
  const key = await crypto.subtle.importKey('raw', await derive(salt, secret, utf8('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt'])
  const nonce = await derive(salt, secret, utf8('Content-Encoding: nonce\0'), 12)
  // The 2 marks the last (here the only) record.
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, join(utf8(message), new Uint8Array([2])))
  // Salt, record size 4096, then our public key and its length.
  return join(salt, new Uint8Array([0, 0, 16, 0, ours.length]), ours, new Uint8Array(sealed))
}

async function sign(audience: string, subject: string, { public_key, private_key }: Keys) {
  const point = decode(public_key)
  const jwk = { kty: 'EC', crv: 'P-256', x: encode(point.slice(1, 33)), y: encode(point.slice(33)), d: private_key }
  const key = await crypto.subtle.importKey('jwk', jwk, SIGN, false, ['sign'])
  const expires = Math.floor(Date.now() / 1000) + 12 * 60 * 60
  const claims = [{ typ: 'JWT', alg: 'ES256' }, { aud: audience, exp: expires, sub: subject }].map((part) => encode(utf8(JSON.stringify(part)))).join('.')
  return `${claims}.${encode(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8(claims)))}`
}

async function derive(salt: Bytes, secret: BufferSource, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8))
}

const utf8 = (text: string) => new TextEncoder().encode(text) as Bytes

function join(...parts: Bytes[]): Bytes {
  const all = new Uint8Array(parts.reduce((size, part) => size + part.length, 0))
  let at = 0
  for (const part of parts) {
    all.set(part, at)
    at += part.length
  }
  return all
}

export function encode(bytes: ArrayBuffer | Bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

export function decode(text: string): Bytes {
  return Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (char) => char.charCodeAt(0))
}
