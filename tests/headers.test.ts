// The browser protections Vercel adds to every page.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const [{ source, headers }] = JSON.parse(read('vercel.json')).headers as { source: string; headers: { key: string; value: string }[] }[]
const value = (key: string) => headers.find((header) => header.key === key)?.value ?? ''
const policy = Object.fromEntries(value('Content-Security-Policy').split('; ').map((part) => [part.split(' ')[0], part.split(' ').slice(1)]))

test('only our own scripts run, and no other site can show okayd inside its page', () => {
  assert.equal(source, '/(.*)')
  // Browsers read line endings as \n, whatever the file has.
  const inline = [...read('index.html').replaceAll('\r\n', '\n').matchAll(/<script>([\s\S]*?)<\/script>/g)]
  const prints = inline.map(([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`)
  assert.deepEqual(policy['script-src'], ["'self'", ...prints])
  assert.deepEqual(policy['frame-ancestors'], ["'none'"])
  assert.deepEqual(policy['object-src'], ["'none'"])
  assert.equal(value('X-Frame-Options'), 'DENY')
  assert.equal(value('X-Content-Type-Options'), 'nosniff')
})
