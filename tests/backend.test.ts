// Runs the real migrations on an in-memory Postgres, with small stand-ins for
// Supabase Auth and Storage, and sends requests through the real client function.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { after, afterEach, before, beforeEach, test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { decode, encode, encrypt, send as sendPush } from '../supabase/functions/_shared/webpush.ts'
import { handle } from '../supabase/functions/client/handler.ts'
import { messageHtml } from '../supabase/functions/send-email/html.ts'
import { handle as emailHandler, type Setup } from '../supabase/functions/send-email/handler.ts'
import { handle as pushKey } from '../supabase/functions/push-key/handler.ts'
import { driveError, drivePreview } from '../src/lib/drive.ts'

const migrations = new URL('../supabase/migrations/', import.meta.url)
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])
const MARIA = '00000000-0000-4000-8000-000000000001'
const OTHER = '00000000-0000-4000-8000-000000000002'

let db: PGlite
let prepared: PGlite
let receipts: Set<string>
let pushed: { url: string; init: any }[] // what push services were asked to deliver
let pushStatus: number
let pushing: Promise<void>

const stubs = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth; create schema storage;
  grant usage on schema auth, storage, public to anon, authenticated, service_role;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb, email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create table storage.objects (bucket_id text, name text, metadata jsonb, primary key (bucket_id, name));
  alter table storage.objects enable row level security;
  grant all on storage.objects to anon, authenticated, service_role;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  create schema realtime; grant usage on schema realtime to anon, authenticated, service_role;
  create table realtime.messages (topic text, extension text, event text, payload jsonb, private boolean);
  alter table realtime.messages enable row level security;
  grant select, insert on realtime.messages to anon, authenticated, service_role;
  create function realtime.topic() returns text language sql stable as $$ select current_setting('realtime.topic', true) $$;
  create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
    $$ insert into realtime.messages values (topic, 'broadcast', event, payload, private) $$;
  create schema vault;
  create table vault.secrets (id uuid primary key default gen_random_uuid(), secret text);
  create view vault.decrypted_secrets as select id, secret as decrypted_secret from vault.secrets;
  create function vault.create_secret(new_secret text) returns uuid language sql as
    $$ insert into vault.secrets (secret) values (new_secret) returning id $$;
  -- The older hosted default: everything exposed. The migrations must undo it.
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`

before(async () => {
  prepared = new PGlite()
  await prepared.exec(stubs)
  for (const file of readdirSync(migrations).sort()) await prepared.exec(readFileSync(new URL(file, migrations), 'utf8'))
  await prepared.query('insert into auth.users values ($1, $2, \'maria@example.com\'), ($3, null, \'other@example.com\')', [MARIA, { display_name: 'Maria' }, OTHER])
})
beforeEach(async () => {
  db = (await prepared.clone()) as PGlite
  receipts = new Set()
  pushed = []
  pushStatus = 201
  pushing = Promise.resolve()
})
afterEach(() => db.close())
after(() => prepared.close())

async function as<T = any>(role: string, user: string | null, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user ?? ''])
    await tx.exec(`set local role ${role}`)
    return (await tx.query<T>(sql, params)).rows
  })
}
const editor = (sql: string, params?: unknown[]) => as('authenticated', MARIA, sql, params)
const stranger = (sql: string, params?: unknown[]) => as('authenticated', OTHER, sql, params)
const secretKey = (sql: string, params?: unknown[]) => as('service_role', null, sql, params)
const status = async (id: string) => (await editor('select status from projects where id = $1', [id]))[0].status

// Stands in for supabase-js with the secret key.
const admin = {
  async rpc(name: string, args: Record<string, unknown> = {}) {
    const keys = Object.keys(args)
    try {
      const rows = await secretKey(`select * from ${name}(${keys.map((key, i) => `${key} => $${i + 1}`)})`, Object.values(args))
      return { data: name === 'client_final_file' ? rows : (rows[0]?.[name] ?? null), error: null }
    } catch (error: any) {
      return { data: null, error: { code: error.code, message: error.message } }
    }
  },
  // Just the one read the handler makes.
  from: (table: string) => {
    const where: [string, unknown][] = []
    const query = {
      select: () => query,
      eq: (column: string, value: unknown) => (where.push([column, value]), query),
      limit: () => query,
      maybeSingle: async () => {
        const rows = await secretKey(`select * from ${table} where ${where.map(([column], i) => `${column} = $${i + 1}`).join(' and ')} limit 1`, where.map(([, value]) => value))
        return { data: rows[0] ?? null, error: null }
      },
    }
    return query
  },
  storage: {
    from: (bucket: string) => ({
      createSignedUrls: async (paths: string[]) => ({ data: paths.map((path) => ({ path, signedUrl: `signed:${path}` })), error: null }),
      createSignedUrl: async (path: string, seconds: number) => ({ data: { signedUrl: `signed:${bucket}/${path}?${seconds}` }, error: null }),
      upload: async (path: string) => (receipts.add(path), { error: null }),
      remove: async ([path]: string[]) => (receipts.delete(path), { error: null }),
    }),
  },
} as any

const push = {
  subject: 'https://okayd.test',
  request: (async (url: string, init: any) => (pushed.push({ url, init }), new Response(null, { status: pushStatus }))) as unknown as typeof fetch,
  background: (work: Promise<void>) => void (pushing = work),
}

async function send(content: string | FormData) {
  // Serialized first, so the handler reads plain bytes as it would from the network.
  const { headers, body } = new Request('http://x', { method: 'POST', body: content })
  const bytes = await new Response(body).arrayBuffer()
  const res = await handle(new Request('http://x', { method: 'POST', body: bytes, headers }), admin, push)
  await pushing
  return { code: res.status, body: await res.json() }
}
const client = (token: string, action: string, rest = {}) => send(JSON.stringify({ token, action, ...rest }))

function pay(token: string, file: Uint8Array<ArrayBuffer> = PNG, type = 'image/png', rest = {}) {
  const form = new FormData()
  for (const [key, value] of Object.entries({ token, action: 'submit_payment', method: 'gcash', reference: 'REF12345', ...rest })) form.set(key, value)
  form.set('receipt', new File([file], 'receipt.png', { type }))
  return send(form)
}

async function upload(bucket: string, project: string, by = editor) {
  const path = `${project}/${randomUUID()}.mp4`
  await by('insert into storage.objects values ($1, $2, $3)', [bucket, path, { mimetype: 'video/mp4', size: 1000 }])
  return path
}

async function newProject() {
  const [{ id }] = await editor(`insert into projects (title, client_name, amount) values ('Reel', 'Ana', 5000) returning id`)
  await editor(`insert into briefs (project_id, goal, deliverables) values ($1, 'Sell shoes', 'One reel')`, [id])
  const [{ token }] = await editor('select create_client_link($1) as token', [id])
  return { id: id as string, token: token as string }
}
const addVersion = async (id: string) =>
  (await editor('insert into versions (project_id, preview_path) values ($1, $2) returning *', [id, await upload('previews', id)]))[0]

async function upTo(target: 'brief_sent' | 'in_review' | 'approved' | 'payment_sent') {
  const project = await newProject()
  await editor(`update projects set status = 'brief_sent' where id = $1`, [project.id])
  if (target === 'brief_sent') return { ...project, version: '' }
  assert.equal((await client(project.token, 'approve_brief')).code, 200)
  const version = (await addVersion(project.id)).id as string
  if (target === 'in_review') return { ...project, version }
  assert.equal((await client(project.token, 'approve_version', { version_id: version })).code, 200)
  if (target === 'approved') return { ...project, version }
  assert.equal((await pay(project.token)).code, 200)
  return { ...project, version }
}

test('the whole flow, from draft to download', async () => {
  const { id, token, version } = await upTo('payment_sent')
  assert.equal(await status(id), 'payment_sent')
  assert.deepEqual(await client(token, 'download'), { code: 403, body: { error: 'not_unlocked' } })

  await editor('update versions set final_path = $1, final_name = $2 where id = $3', [await upload('finals', id), 'reel.mp4', version])
  assert.equal((await client(token, 'download')).code, 403)
  assert.equal((await client(token, 'view')).body.final_ready, false)

  await editor(`update payments set state = 'confirmed' where project_id = $1`, [id])
  assert.equal(await status(id), 'paid')
  const { code, body } = await client(token, 'download')
  assert.equal(code, 200)
  assert.match(body.url, /^signed:finals\/.*\?60$/)
})

test('a client sees their receipt only once the payment is confirmed', async () => {
  const { id, token } = await upTo('payment_sent')
  const refused = { code: 404, body: { error: 'not_found' } }
  assert.deepEqual(await client(token, 'receipt'), refused)
  // Sent twice: the first was marked as not received, the second confirmed.
  await editor(`update payments set state = 'rejected', reject_reason = 'Not there' where project_id = $1`, [id])
  assert.deepEqual(await client(token, 'receipt'), refused)
  assert.equal((await pay(token, PNG, 'image/png', { reference: 'NEW98765', send_anyway: 'true' })).code, 200)
  await editor(`update payments set state = 'confirmed' where project_id = $1 and state = 'submitted'`, [id])
  const [{ receipt_path }] = await editor(`select receipt_path from payments where project_id = $1 and state = 'confirmed'`, [id])
  assert.deepEqual(await client(token, 'receipt'), { code: 200, body: { url: `signed:receipts/${receipt_path}?600`, pdf: false } })
  // Someone else's link opens nothing of this project.
  const other = await upTo('approved')
  assert.equal((await pay(other.token, PNG, 'image/png', { send_anyway: 'true' })).code, 200)
  assert.deepEqual(await client(other.token, 'receipt'), refused)
  assert.deepEqual(await client('a'.repeat(64), 'receipt'), refused)
  await editor('select revoke_client_link($1)', [id])
  assert.deepEqual(await client(token, 'receipt'), refused)
})

test('only the owner can set paid', async () => {
  const { id } = await upTo('payment_sent')
  await assert.rejects(secretKey(`update projects set status = 'paid' where id = $1`, [id]), /status_change_not_allowed/)
  await assert.rejects(secretKey(`update payments set state = 'confirmed' where project_id = $1`, [id]), /permission denied/)
  // Even the database superuser role, as in the dashboard's SQL editor.
  await assert.rejects(db.query(`update projects set status = 'paid' where id = $1`, [id]), /status_change_not_allowed/)
  await assert.rejects(db.query(`update payments set state = 'confirmed' where project_id = $1`, [id]), /only_the_owner/)
  await stranger(`update payments set state = 'confirmed' where project_id = $1`, [id])
  await stranger(`update projects set status = 'paid' where id = $1`, [id])
  await assert.rejects(as('anon', null, `update projects set status = 'paid' where id = $1`, [id]), /permission denied/)
  assert.equal(await status(id), 'payment_sent')
  // The owner has to confirm the payment itself.
  await assert.rejects(editor(`update projects set status = 'paid' where id = $1`, [id]), /status_change_not_allowed/)
})

test('owners cannot skip the client or rewrite history', async () => {
  const { id } = await upTo('brief_sent')
  for (const next of ['brief_approved', 'in_review', 'approved', 'payment_sent', 'paid'])
    await assert.rejects(editor('update projects set status = $1 where id = $2', [next, id]), /status_change_not_allowed/)
  await assert.rejects(editor('update projects set amount = 1 where id = $1', [id]), /amount_is_locked/)
  await assert.rejects(editor('update projects set approved_at = now() where id = $1', [id]), /permission denied/)
  await assert.rejects(editor('update projects set owner_id = $1 where id = $2', [OTHER, id]), /permission denied/)
  await assert.rejects(editor(`insert into projects (title, client_name, amount, status) values ('a', 'b', 1, 'paid')`), /permission denied/)
  await editor(`update briefs set goal = 'changed' where project_id = $1`, [id])
  assert.equal((await editor('select goal from briefs where project_id = $1', [id]))[0].goal, 'Sell shoes')
  await editor(`update projects set status = 'draft' where id = $1`, [id])
  await editor(`update briefs set goal = 'changed' where project_id = $1`, [id])
  assert.equal((await editor('select goal from briefs where project_id = $1', [id]))[0].goal, 'changed')
})

test('editors and anonymous visitors cannot see or touch other work', async () => {
  const { id, version } = await upTo('payment_sent')
  for (const table of ['projects', 'briefs', 'versions', 'comments', 'change_requests', 'payments']) {
    assert.deepEqual(await stranger(`select * from ${table}`), [], table)
    await assert.rejects(as('anon', null, `select * from ${table}`), /permission denied/, table)
  }
  assert.deepEqual((await stranger('select id from profiles')).map((row) => row.id), [OTHER])
  assert.deepEqual(await stranger('select * from storage.objects'), [])
  await assert.rejects(stranger('select create_client_link($1)', [id]), /project_not_found/)
  await assert.rejects(stranger(`insert into comments (project_id, version_id, body) values ($1, $2, 'hi')`, [id, version]), /row-level security/)
  await assert.rejects(upload('finals', id, stranger), /row-level security/)
  for (const role of ['anon', 'authenticated']) {
    await assert.rejects(as(role, role === 'anon' ? null : MARIA, 'select client_view($1)', [id]), /permission denied/)
    await assert.rejects(as(role, role === 'anon' ? null : MARIA, 'select * from private.client_links'), /permission denied/)
  }
  const open = await db.query(`select tablename from pg_tables where schemaname in ('public', 'private') and not rowsecurity`)
  assert.deepEqual(open.rows, [])
})

test('another editor cannot change, delete or email someone else\'s work', async () => {
  const { id } = await upTo('payment_sent')
  for (const sql of [
    `update projects set title = 'x', client_email = 'x@example.com' where id = $1 returning id`,
    `update versions set final_name = null, final_path = null where project_id = $1 returning id`,
    `update payments set state = 'confirmed' where project_id = $1 returning id`,
    `update notifications set read_at = now() where project_id = $1 returning id`,
    `delete from projects where id = $1 returning id`,
  ]) assert.deepEqual(await stranger(sql, [id]), [], sql)
  // Their payment details decide where clients send money.
  assert.deepEqual(await stranger(`update profiles set gcash_number = '09999999999' where id = $1 returning id`, [MARIA]), [])
  await assert.rejects(stranger('insert into projects (owner_id, title, client_name, amount) values ($1, \'x\', \'x\', 1)', [MARIA]), /permission denied/)
  assert.equal((await stranger(`select begin_client_email($1, 'brief_ready') as sent`, [id]))[0].sent.error, 'project_not_found')
  for (const table of ['profiles', 'notifications', 'push_devices', 'client_emails']) {
    await assert.rejects(as('anon', null, `select * from ${table}`), /permission denied/, table)
  }
  assert.equal(await status(id), 'payment_sent')
})

test('editors cannot forge client comments or link files that are missing or not theirs', async () => {
  const { id } = await upTo('in_review')
  await assert.rejects(editor(`insert into comments (project_id, author, body) values ($1, 'client', 'ok')`, [id]), /permission denied/)
  await assert.rejects(editor('insert into versions (project_id, preview_path) values ($1, $2)', [id, `${id}/${randomUUID()}.mp4`]), /file_not_uploaded/)
  const second = await upTo('in_review')
  const elsewhere = await upload('previews', second.id)
  await assert.rejects(editor('insert into versions (project_id, preview_path) values ($1, $2)', [id, elsewhere]), /another_project/)
  await assert.rejects(editor(`insert into storage.objects values ('previews', $1, '{}')`, [`${id}/../x.mp4`]), /row-level security/)
  await assert.rejects(upload('receipts', id), /row-level security/)
})

test('tokens: wrong, replaced and draft links do not work', async () => {
  const { id, token } = await newProject()
  assert.match(token, /^[0-9a-f]{64}$/)
  assert.equal((await client(token, 'view')).code, 404) // still a draft
  await editor(`update projects set status = 'brief_sent' where id = $1`, [id])
  assert.equal((await client(token, 'view')).code, 200)
  assert.equal((await client('a'.repeat(64), 'view')).code, 404)
  assert.equal((await client('nope', 'view')).code, 404)
  assert.equal((await db.query('select 1 from private.client_links where token_hash = $1', [token])).rows.length, 0)
  const link = async (name: string, by = editor) => (await by(`select ${name}($1) as token`, [id]))[0].token
  assert.equal(await link('create_client_link'), token) // copying again keeps the same link
  assert.equal(await link('get_client_link'), token)
  assert.equal(await link('get_client_link', stranger), null)
  await link('revoke_client_link', stranger)
  assert.equal((await client(token, 'view')).code, 200)
  await link('revoke_client_link')
  assert.equal(await link('get_client_link'), null)
  assert.equal((await db.query('select 1 from vault.secrets')).rows.length, 0)
  const fresh = await link('create_client_link')
  assert.notEqual(fresh, token)
  assert.equal((await client(token, 'view')).code, 404)
  assert.equal((await client(fresh, 'view')).code, 200)
})

test('the client view leaks nothing private', async () => {
  const { id, token, version } = await upTo('in_review')
  await editor(`update profiles set gcash_number = '09170000000'`)
  await editor(`update projects set client_email = 'ana@example.com' where id = $1`, [id])
  await editor('update versions set final_path = $1, final_name = $2 where id = $3', [await upload('finals', id), 'reel.mp4', version])
  const { body } = await client(token, 'view')
  assert.equal(body.editor_name, 'Maria')
  assert.equal(body.pay_to, null)
  assert.match(body.versions[0].preview_url, /^signed:/)
  assert.doesNotMatch(JSON.stringify(body), /final_path|reel\.mp4|preview_path|receipt|example\.com|0917/)
  await client(token, 'approve_version', { version_id: version })
  assert.equal((await client(token, 'view')).body.pay_to.gcash_number, '09170000000')
})

test('client actions only work at the right time', async () => {
  const { id, token, version } = await upTo('in_review')
  assert.equal((await client(token, 'approve_brief')).body.error, 'status_change_not_allowed')
  assert.equal((await pay(token)).body.error, 'payment_not_expected')
  assert.equal(receipts.size, 0) // the refused receipt was cleaned up
  assert.equal((await client(token, 'comment', { body: 'On the brief' })).body.error, 'comments_are_closed')
  assert.equal((await client(token, 'comment', { version_id: version, body: 'Longer title', time_ms: 14000 })).code, 200)
  const other = await upTo('in_review')
  assert.equal((await client(token, 'comment', { version_id: other.version, body: 'x' })).code, 400)
  const newer = await addVersion(id)
  assert.equal(newer.number, 2)
  assert.equal((await client(token, 'approve_version', { version_id: version })).body.error, 'newer_version_available')
  assert.equal((await client(token, 'approve_version', { version_id: newer.id })).code, 200)
  await assert.rejects(addVersion(id), /row-level security/)
})

test('included rounds run out, then the client has to accept a fee', async () => {
  const { id, token, version } = await upTo('in_review') // two rounds included
  const view = async () => (await client(token, 'view')).body
  const ask = (v: string, note?: string) => client(token, 'request_changes', { version_id: v, note })
  const setFee = (state: string, fee: number | null, by = editor) =>
    by(`update change_requests set state = $1, fee = $2 where project_id = $3 and state in ('needs_fee', 'fee_offered')`, [state, fee, id])

  assert.equal((await ask(version)).body.error, 'say_what_to_change')
  assert.equal((await view()).rounds_left, 2)
  assert.equal((await ask(version, 'Bigger logo')).code, 200)
  assert.equal((await view()).rounds_left, 1)
  assert.equal((await ask(version, 'And again')).body.error, 'changes_in_progress')
  assert.equal((await client(token, 'approve_version', { version_id: version })).body.error, 'changes_in_progress')
  await assert.rejects(editor(`update change_requests set state = 'done' where project_id = $1`, [id]), /change_request_not_allowed/)

  const two = await addVersion(id)
  assert.equal((await ask(version, 'Old version')).body.error, 'newer_version_available')
  await ask(two.id, 'Warmer color')
  const three = await addVersion(id)
  assert.equal((await view()).rounds_left, 0)

  assert.equal((await ask(three.id, 'One more')).code, 200)
  assert.equal((await view()).change_request.state, 'needs_fee')
  await assert.rejects(addVersion(id), /fee_not_settled/)
  await assert.rejects(setFee('accepted', 900), /change_request_not_allowed/) // can't accept for the client
  await assert.rejects(setFee('fee_offered', 0), /change_request_not_allowed/)
  await setFee('fee_offered', 900, stranger)
  assert.equal((await view()).change_request.state, 'needs_fee')
  await setFee('fee_offered', 900)
  await setFee('fee_offered', 1000.5)
  assert.equal((await client(token, 'answer_fee', { accept: true, fee: 900 })).body.error, 'fee_changed')
  assert.equal((await view()).total, 5000)
  await db.query('delete from private.rate_limits') // a minute later
  assert.equal((await client(token, 'answer_fee', { accept: true, fee: 1000.5 })).code, 200)
  assert.equal((await view()).total, 6000.5)
  await assert.rejects(editor('update projects set addons = 9000 where id = $1', [id]), /permission denied/)
  await assert.rejects(secretKey('update projects set addons = 9000 where id = $1', [id]), /addons_must_match/)

  const four = await addVersion(id)
  assert.equal((await client(token, 'approve_version', { version_id: four.id })).code, 200)
  assert.equal((await pay(token)).code, 200)
  assert.equal(Number((await editor('select amount from payments'))[0].amount), 6000.5)
})

test('an extra round can be free, declined, or dropped by approving', async () => {
  const { id, token, version } = await upTo('in_review')
  await db.query('alter table briefs disable trigger all')
  await db.query('update briefs set revisions_included = 0')
  const ask = (v: string) => client(token, 'request_changes', { version_id: v, note: 'More' })
  const state = async () => (await client(token, 'view')).body.change_request.state
  await ask(version)
  await editor(`update change_requests set state = 'accepted', fee = 0 where state = 'needs_fee'`)
  const two = await addVersion(id)
  assert.equal(await state(), 'done')
  await ask(two.id)
  await editor(`update change_requests set state = 'fee_offered', fee = 500 where state = 'needs_fee'`)
  await client(token, 'answer_fee', { accept: false, fee: 500 })
  assert.equal(await state(), 'declined')
  await db.query('delete from private.rate_limits') // a minute later
  await ask(two.id)
  assert.equal((await client(token, 'approve_version', { version_id: two.id })).code, 200)
  assert.equal(await state(), 'declined')
  assert.equal((await client(token, 'view')).body.total, 5000)
  // Approved means locked, for both sides.
  await assert.rejects(addVersion(id), /row-level security/)
  await assert.rejects(editor(`insert into comments (project_id, version_id, body) values ($1, $2, 'hi')`, [id, two.id]), /row-level security/)
  assert.equal((await client(token, 'comment', { version_id: two.id, body: 'hi' })).body.error, 'comments_are_closed')
})

test('a rejected payment can be sent again', async () => {
  const { id, token } = await upTo('payment_sent')
  assert.equal((await pay(token)).body.error, 'payment_not_expected')
  await assert.rejects(editor(`update payments set state = 'rejected' where project_id = $1`, [id]), /check constraint/)
  await editor(`update payments set state = 'rejected', reject_reason = 'Not in my account' where project_id = $1`, [id])
  assert.equal(await status(id), 'approved')
  await assert.rejects(editor(`update payments set state = 'confirmed' where project_id = $1`, [id]), /already_reviewed/)
  assert.equal((await client(token, 'view')).body.payment.reject_reason, 'Not in my account')
  assert.equal((await pay(token, PNG, 'image/png', { send_anyway: 'true' })).code, 200)
  assert.equal(await status(id), 'payment_sent')
})

test('a reference number or receipt used before gets a warning', async () => {
  const first = await upTo('payment_sent')
  const second = await upTo('approved')
  const warned = { code: 409, body: { error: 'payment_sent_before' } }
  const photo = new Uint8Array([...PNG, 9])
  assert.deepEqual(await pay(second.token, photo, 'image/png', { reference: 'ref-123 45' }), warned) // same number, written differently
  assert.deepEqual(await pay(second.token, PNG, 'image/png', { reference: 'NEW98765' }), warned) // same receipt
  assert.equal(await status(second.id), 'approved')
  assert.equal(receipts.size, 1) // refused receipts are not kept
  assert.equal((await pay(second.token, photo, 'image/png', { reference: '-- 12 --' })).code, 400)
  assert.equal((await pay(second.token, photo, 'image/png', { reference: 'NEW98765' })).code, 200)
  assert.equal((await editor('select count(*)::int n from payments'))[0].n, 2)
  assert.equal(await status(first.id), 'payment_sent')
})

test('another editor\'s payments never cause a warning', async () => {
  await upTo('payment_sent')
  const mine = await upTo('approved')
  await db.exec('set session_replication_role = replica')
  await db.query('update projects set owner_id = $1 where id = $2', [OTHER, mine.id])
  await db.exec('set session_replication_role = origin')
  assert.equal((await pay(mine.token)).code, 200)
})

test('editors are notified once per thing a client does', async () => {
  const kinds = async () => (await editor('select kind, times from notifications order by created_at, kind')).map((n) => `${n.kind} ${n.times}`)
  const { id, token, version } = await upTo('in_review')
  assert.deepEqual(await kinds(), ['brief_approved 1'])
  await client(token, 'comment', { version_id: version, body: 'One' })
  await client(token, 'comment', { version_id: version, body: 'Two' })
  await editor('insert into comments (project_id, version_id, body) values ($1, $2, $3)', [id, version, 'My own reply'])
  assert.deepEqual(await kinds(), ['brief_approved 1', 'comment 2'])
  await editor('update notifications set read_at = now()')
  await client(token, 'request_changes', { version_id: version, note: 'Bigger logo' }) // a note and a request
  assert.deepEqual((await kinds()).slice(2), ['changes_requested 1'])
  await addVersion(id)
  const [{ id: latest }] = await editor('select id from versions where project_id = $1 order by number desc limit 1', [id])
  await client(token, 'approve_version', { version_id: latest })
  await pay(token)
  assert.deepEqual((await kinds()).slice(3), ['version_approved 1', 'payment_sent 1'])

  assert.equal((await stranger('select * from notifications')).length, 0)
  assert.equal((await stranger('update notifications set read_at = null returning id')).length, 0)
  await assert.rejects(editor(`update notifications set kind = 'comment'`), /permission denied/)
  await assert.rejects(editor(`insert into notifications (owner_id, project_id, kind) values ($1, $2, 'comment')`, [MARIA, id]), /permission denied/)
})

// A browser's side of a subscription, and how it opens a message.
async function browser(endpoint: string) {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair
  const mine = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))
  const auth = crypto.getRandomValues(new Uint8Array(16))
  const hkdf = async (salt: any, secret: any, info: any, size: number) =>
    crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']), size * 8)
  return {
    device: [endpoint, encode(mine), encode(auth)],
    async open(body: Uint8Array<ArrayBuffer>) {
      const salt = body.slice(0, 16)
      const theirs = body.slice(21, 86)
      const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, pair.privateKey, 256)
      const secret = await hkdf(auth, shared, Buffer.concat([Buffer.from('WebPush: info\0'), mine, theirs]), 32)
      const key = await crypto.subtle.importKey('raw', await hkdf(salt, secret, Buffer.from('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['decrypt'])
      const iv = await hkdf(salt, secret, Buffer.from('Content-Encoding: nonce\0'), 12)
      const text = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, body.slice(86)))
      assert.equal(text.at(-1), 2)
      return JSON.parse(new TextDecoder().decode(text.slice(0, -1)))
    },
  }
}
const FCM = 'https://fcm.googleapis.com/fcm/send/'
const turnOn = (device: string[], by = editor) => by('select add_push_device($1, $2, $3)', device)

test('asking for changes keeps comments that were already waiting', async () => {
  const { token, version } = await upTo('in_review')
  await client(token, 'comment', { version_id: version, body: 'One' })
  await client(token, 'comment', { version_id: version, body: 'Two' })
  await client(token, 'request_changes', { version_id: version, note: 'Bigger logo' })
  const kinds = (await editor('select kind, times from notifications')).map((n) => `${n.kind} ${n.times}`)
  assert.deepEqual(kinds.sort(), ['brief_approved 1', 'changes_requested 1', 'comment 2'])
})

test('push messages are encrypted exactly as in the standard', async () => {
  // RFC 8291, appendix A
  const point = decode('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8')
  const P256 = { name: 'ECDH', namedCurve: 'P-256' }
  const jwk = { kty: 'EC', crv: 'P-256', x: encode(point.slice(1, 33)), y: encode(point.slice(33)) }
  const pair = {
    publicKey: await crypto.subtle.importKey('jwk', jwk, P256, true, []),
    privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, P256, true, ['deriveBits']),
  }
  const device = { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }
  assert.equal(
    encode(await encrypt('When I grow up, I want to be a watermelon', device, { salt: decode('DGv6ra1nlYgDCS1FRnbzlw'), pair })),
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
  )
})

test('editors get a push for each decision, without money, references or files', async () => {
  const first = await (await pushKey(admin)).json()
  assert.match(first.key, /^[A-Za-z0-9_-]{87}$/)
  assert.deepEqual(await (await pushKey(admin)).json(), first) // made once
  const phone = await browser(FCM + 'phone')
  await turnOn(phone.device)

  const { id, token, version } = await upTo('in_review')
  await client(token, 'comment', { version_id: version, body: 'Secret words' })
  assert.equal((await client(token, 'approve_version', { version_id: randomUUID() })).code, 409) // refused, so nothing to say
  await client(token, 'request_changes', { version_id: version, note: 'Bigger logo' })
  const two = await addVersion(id)
  await client(token, 'request_changes', { version_id: two.id, note: 'Again' })
  const three = await addVersion(id)
  await client(token, 'request_changes', { version_id: three.id, note: 'Once more' })
  await editor(`update change_requests set state = 'fee_offered', fee = 777 where project_id = $1 and state = 'needs_fee'`, [id])
  await client(token, 'answer_fee', { accept: true, fee: 777 })
  const four = await addVersion(id)
  await client(token, 'approve_version', { version_id: four.id })
  assert.equal((await pay(token)).code, 200)

  const messages = await Promise.all(pushed.map(({ init }) => phone.open(init.body)))
  assert.deepEqual(messages.map(({ title }) => title), [
    'Ana approved the brief', 'Ana left a comment', 'Ana asked for changes', 'Ana asked for changes', 'Ana wants an extra round',
    'Ana accepted your add-on fee', 'Ana approved the final version', 'Ana sent a payment receipt',
  ])
  assert.deepEqual(messages[0], { title: 'Ana approved the brief', body: 'Reel', path: `/projects/${id}`, tag: `${id}:brief_approved` })
  assert.doesNotMatch(JSON.stringify(messages.map(({ title, body }) => title + body)), /777|5000|5777|REF12345|receipt\.png|Secret/)

  // The signature names the push service and checks out against the public key.
  const [, jwt, key] = pushed[0].init.headers.authorization.match(/^vapid t=(.+), k=(.+)$/)
  assert.equal(key, first.key)
  const [head, claims, signature] = jwt.split('.')
  assert.equal(JSON.parse(Buffer.from(claims, 'base64url').toString()).aud, 'https://fcm.googleapis.com')
  const ES256 = { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' }
  assert.ok(await crypto.subtle.verify(ES256, await crypto.subtle.importKey('raw', decode(key), ES256, false, ['verify']), decode(signature), Buffer.from(`${head}.${claims}`)))
})

test('each kind of notification can be turned off', async () => {
  await pushKey(admin)
  await turnOn((await browser(FCM + 'phone')).device)
  await editor(`update profiles set muted = '{brief_approved,changes_requested}'`)
  const { token, version } = await upTo('in_review')
  await client(token, 'request_changes', { version_id: version, note: 'Bigger logo' })
  // The request is off, but the note that came with it is still a comment.
  assert.equal(pushed.length, 1)
  assert.deepEqual((await editor('select kind from notifications')).map(({ kind }) => kind), ['comment'])
  await stranger(`update profiles set muted = '{comment}' where id = $1`, [MARIA])
  assert.deepEqual((await editor('select muted from profiles where id = $1', [MARIA]))[0].muted, ['brief_approved', 'changes_requested'])
})

test('push devices: only known services, own rows, and dead ones are forgotten', async () => {
  await pushKey(admin)
  const mine = await browser(FCM + 'shared-laptop')
  for (const url of ['http://fcm.googleapis.com/x', 'https://evil.example/fcm.googleapis.com/', 'https://fcm.googleapis.com@evil.example/', 'https://fcm.googleapis.com.evil.example/', 'https://127.0.0.1/', 'https://evilpush.apple.com.x/']) {
    await assert.rejects(turnOn([url, mine.device[1], mine.device[2]]), /check constraint/, url)
    assert.equal(await sendPush({ endpoint: url, p256dh: mine.device[1], auth: mine.device[2] }, {}, { public_key: '', private_key: '' }, '', push.request), 'gone')
  }
  for (const url of ['https://updates.push.services.mozilla.com/wpush/v2/a', 'https://web.push.apple.com/a', 'https://wns2-sg2p.notify.windows.com/w/?token=a']) await turnOn([url, mine.device[1], mine.device[2]], stranger)
  assert.equal(pushed.length, 0)

  await turnOn(mine.device, stranger) // someone else used this browser before
  await turnOn(mine.device)
  assert.equal((await editor('select * from push_devices')).length, 1)
  assert.equal((await stranger('select * from push_devices')).length, 3)
  assert.equal((await stranger('delete from push_devices where endpoint = $1 returning id', [mine.device[0]])).length, 0)
  await assert.rejects(as('anon', null, 'select * from push_devices'), /permission denied/)
  await assert.rejects(as('anon', null, 'select add_push_device($1, $2, $3)', mine.device), /permission denied/)
  await assert.rejects(editor('select take_push($1)', [randomUUID()]), /permission denied/)
  await assert.rejects(editor('select private.take_push($1)', [randomUUID()]), /permission denied/)
  await assert.rejects(editor('select * from private.push_key'), /permission denied/)

  pushStatus = 500 // their problem: the client's approval still counts, and the device stays
  const { token, version } = await upTo('in_review')
  assert.equal((await editor('select * from push_devices')).length, 1)
  pushStatus = 410
  assert.equal((await client(token, 'approve_version', { version_id: version })).code, 200)
  assert.equal((await editor('select * from push_devices')).length, 0)
  for (let i = 0; i < 12; i++) await turnOn([FCM + i, mine.device[1], mine.device[2]])
  assert.equal((await editor('select * from push_devices')).length, 10)
})

test('emails: standard text, one link, and only what just happened', async () => {
  const { id, token } = await upTo('brief_sent')
  const sent: any[] = []
  let broken: unknown
  const setup: Setup = { appUrl: 'https://okayd.test/any/path', send: async (mail) => { if (broken) throw broken; sent.push(mail) }, picture: 'https://okayd.test/kay.png' }
  const caller = (by: typeof editor) => ({
    async rpc(name: string, args: Record<string, unknown>) {
      const keys = Object.keys(args)
      try {
        return { data: (await by(`select ${name}(${keys.map((key, i) => `${key} => $${i + 1}`)}) as x`, Object.values(args)))[0].x, error: null }
      } catch (error) {
        return { data: null, error }
      }
    },
  }) as any
  const email = async (kind: string, by = editor, with_ = setup, extra = {}) => {
    const res = await emailHandler(new Request('http://x', { method: 'POST', body: JSON.stringify({ project_id: id, kind, ...extra }) }), caller(by), admin, with_)
    return `${res.status} ${(await res.json()).error ?? 'ok'}`
  }
  const log = async () => (await editor('select kind, state, error from client_emails order by created_at')).map((row) => Object.values(row).join(' ').trim())

  assert.equal(await email('brief_ready'), '409 email_missing')
  await editor(`update projects set client_email = 'ana@example.com' where id = $1`, [id])
  assert.equal(await email('brief_ready', editor, {}), '503 email_not_set_up')
  assert.equal(await email('brief_ready', stranger), '409 project_not_found')
  assert.equal(await email('payment_confirmed'), '409 message_outdated')
  assert.equal(await email('anything'), '400 invalid_input')
  assert.equal(sent.length, 0)

  // What the request adds is ignored.
  assert.equal(await email('brief_ready', editor, setup, { text: 'Buy now', to: 'x@evil.example', link: 'https://evil.example' }), '200 ok')
  const [{ html, ...plain }] = sent
  assert.deepEqual(html.match(/(?:href|src)="[^"]*"/g), ['src="https://okayd.test/kay.png"', `href="https://okayd.test/c#${token}"`])
  assert.equal(sent.length, 1)
  assert.deepEqual(plain, {
    fromName: 'Maria via Okayd', replyTo: 'maria@example.com', to: 'ana@example.com', subject: 'Brief ready: Reel',
    text: `Hi Ana, the brief for “Reel” is ready. Please read it and approve it, or leave a comment if something should change.\n\nhttps://okayd.test/c#${token}\n\nMaria\n`,
  })

  // Failures are logged as a code, without the address or the server's text.
  broken = Object.assign(new Error('535 rejected ana@example.com'), { code: 'EAUTH', responseCode: 535 })
  assert.equal(await email('brief_ready'), '502 email_failed')
  broken = undefined
  assert.deepEqual(await log(), ['brief_ready sent', 'brief_ready failed EAUTH 535'])
  assert.equal(await email('brief_ready'), '200 ok')
  assert.equal(await email('brief_ready'), '429 email_limit') // three an hour for the same thing
  await db.query('delete from private.rate_limits')
  await db.query(`insert into private.rate_limits (key, hits) values ('email:all', 400)`)
  assert.equal(await email('brief_ready'), '429 email_limit') // the shared account is nearly out
  await db.query('delete from private.rate_limits')

  await client(token, 'approve_brief')
  assert.equal(await email('brief_ready'), '409 message_outdated')
  await editor(`update profiles set display_name = E'Maria\nBcc: x@evil.example' where id = $1`, [MARIA])
  const version = await addVersion(id)
  assert.equal(await email('preview_ready'), '200 ok')
  assert.equal(sent.at(-1).subject, 'Version 1 ready: Reel')
  assert.equal(sent.at(-1).fromName, 'Maria Bcc: x@evil.example via Okayd') // one line
  await editor(`update profiles set display_name = '' where id = $1`, [MARIA])
  await client(token, 'approve_version', { version_id: version.id })
  assert.equal(await email('payment_not_received'), '409 message_outdated')
  await pay(token)
  await editor(`update payments set state = 'rejected', reject_reason = 'Not there' where project_id = $1`, [id])
  assert.equal(await email('payment_not_received'), '200 ok')
  assert.equal(sent.at(-1).fromName, 'Okayd')
  await pay(token, PNG, 'image/png', { reference: 'REF99999', send_anyway: 'true' })
  await editor(`update payments set state = 'confirmed' where project_id = $1 and state = 'submitted'`, [id])
  assert.equal(await email('payment_confirmed'), '200 ok')
  assert.doesNotMatch(JSON.stringify(sent), /5,?000|REF12345|REF99999|₱|Not there/)
  for (const mail of sent) assert.equal(mail.html.match(/<a /g).length, 1)
  for (const mail of sent) assert.equal(mail.text.match(/https?:/g).length, 1)

  await editor('select revoke_client_link($1)', [id])
  assert.equal(await email('payment_confirmed'), '409 link_missing')
  assert.equal((await stranger('select * from client_emails')).length, 0)
  await assert.rejects(editor(`update client_emails set state = 'sent'`), /permission denied/)
  await assert.rejects(editor('select finish_client_email($1, null)', [randomUUID()]), /permission denied/)
  await assert.rejects(as('anon', null, `select begin_client_email($1, 'brief_ready')`, [id]), /permission denied/)
})

test('names and titles stay plain text in designed emails', () => {
  const nasty = `<a href="https://evil.example">'&`
  const html = messageHtml('preview_ready', { client_name: nasty, title: nasty, version: 2, final_ready: false, editor: nasty, link: 'https://okayd.test/c#x' })
  assert.equal(html.match(/<a /g)!.length, 1)
  assert.doesNotMatch(html, /href="https:\/\/evil|<img/)
  assert.equal(html.split('&#60;a href=&#34;https://evil.example&#34;&#62;&#39;&#38;').length - 1, 4) // greeting, sentence, project, from
})

test('add-on fees can be emailed once there is one', async () => {
  const { id, token, version } = await upTo('in_review')
  await editor(`update projects set client_email = 'ana@example.com' where id = $1`, [id])
  const begin = async (kind: string) => (await editor('select begin_client_email($1, $2) as x', [id, kind]))[0].x
  await client(token, 'request_changes', { version_id: version, note: 'a' })
  assert.equal((await begin('preview_ready')).error, 'message_outdated') // it's the editor's turn
  await client(token, 'request_changes', { version_id: (await addVersion(id)).id, note: 'b' })
  await client(token, 'request_changes', { version_id: (await addVersion(id)).id, note: 'c' })
  assert.equal((await begin('addon_fee')).error, 'message_outdated')
  await editor(`update change_requests set state = 'fee_offered', fee = 700 where project_id = $1 and state = 'needs_fee'`, [id])
  assert.equal((await begin('addon_fee')).to, 'ana@example.com')
})

test('live channels carry no data and are only for the right people', async () => {
  const { id, token } = await upTo('payment_sent')
  const live = (await client(token, 'view')).body.live as string
  await db.query('delete from realtime.messages')
  await editor(`update payments set state = 'confirmed' where project_id = $1`, [id])
  const { rows } = await db.query<any>('select distinct topic, event, payload::text, private from realtime.messages order by topic')
  assert.deepEqual(rows, [
    { topic: live, event: 'changed', payload: '{}', private: true },
    { topic: `editor:${MARIA}`, event: 'changed', payload: '{}', private: true },
  ])
  const hears = async (role: string, user: string | null, topic: string) =>
    db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('realtime.topic', $2, true)`, [user ?? '', topic])
      await tx.exec(`set local role ${role}`)
      return (await tx.query('select 1 from realtime.messages limit 1')).rows.length === 1
    })
  assert.equal(await hears('authenticated', MARIA, `editor:${MARIA}`), true)
  assert.equal(await hears('authenticated', OTHER, `editor:${MARIA}`), false)
  assert.equal(await hears('anon', null, `editor:${MARIA}`), false)
  assert.equal(await hears('anon', null, live), true)
  assert.equal(await hears('anon', null, 'client:%'), false)
  await assert.rejects(as('anon', null, `insert into realtime.messages values ($1, 'broadcast', 'changed', '{}', true)`, [live]), /row-level security/)

  // A new link gets a new channel, and pages on the old one are told to look again.
  await db.query('delete from realtime.messages')
  await editor('select revoke_client_link($1)', [id])
  assert.equal((await db.query<any>('select topic from realtime.messages')).rows[0].topic, live)
  const [{ t }] = await editor('select create_client_link($1) as t', [id])
  assert.notEqual((await client(t, 'view')).body.live, live)
})

test('projects can be deleted, except while a payment waits', async () => {
  const { id } = await upTo('payment_sent')
  await editor('delete from projects where id = $1', [id])
  assert.equal(await status(id), 'payment_sent')
  await editor(`update payments set state = 'confirmed' where project_id = $1`, [id])
  await stranger('delete from projects where id = $1', [id])
  assert.equal(await status(id), 'paid')
  await editor('delete from projects where id = $1', [id])
  assert.deepEqual(await editor('select id from projects'), [])
  assert.equal((await db.query('select 1 from vault.secrets')).rows.length, 0)
})

test('saving a project keeps it and its brief together, and only drafts change', async () => {
  const save = (id: string | null, title: string, goal: string) =>
    editor(`select save_project($1, $2, 'Ana', null, 5000, $3, 'One reel', null, '2027-01-15', 3::smallint) as id`, [id, title, goal])
  await assert.rejects(save(null, 'Reel', ' '), /check constraint/)
  assert.deepEqual(await editor('select id from projects'), [])
  const [{ id }] = await save(null, 'Reel', 'Sell shoes')
  await save(id, 'Shoe reel', 'Sell more shoes')
  assert.equal((await editor('select goal from briefs'))[0].goal, 'Sell more shoes')
  await editor(`update projects set status = 'brief_sent' where id = $1`, [id])
  await assert.rejects(save(id, 'New title', 'Other'), /only_drafts/)
})

test('QR codes stay in their owner\'s folder and reach only clients who can pay', async () => {
  const { token, version } = await upTo('in_review')
  const qr = `${MARIA}/${randomUUID()}.png`
  const add = (by: typeof editor) => by(`insert into storage.objects values ('payment-qr', $1, '{}')`, [qr])
  await assert.rejects(add(stranger), /row-level security/)
  await add(editor)
  assert.deepEqual(await stranger('select * from storage.objects'), [])
  await editor('update profiles set qr_path = $1', [qr])
  await assert.rejects(stranger('update profiles set qr_path = $1', [qr]), /check constraint/)
  assert.equal((await client(token, 'view')).body.pay_to, null)
  await client(token, 'approve_version', { version_id: version })
  const { pay_to } = (await client(token, 'view')).body
  assert.match(pay_to.qr_url, /^signed:payment-qr/)
  assert.equal('qr_path' in pay_to, false)
})

test('receipts and input are checked', async () => {
  const { token } = await upTo('approved')
  const html = new TextEncoder().encode('<script>alert(1)</script>')
  assert.deepEqual(await pay(token, html, 'image/png'), { code: 415, body: { error: 'file_type_not_allowed' } })
  const big = new Uint8Array(5 * 1024 * 1024 + 1)
  big.set(PNG)
  assert.equal((await pay(token, big)).code, 413)
  assert.equal((await pay(token, new Uint8Array(6 * 1024 * 1024))).code, 413)
  assert.equal(receipts.size, 0)
  assert.equal((await send('{bad')).code, 400)
  assert.equal((await send('null')).code, 400)
  assert.equal((await client(token, 'drop_tables')).code, 400)
  assert.equal((await client(token, 'approve_version', { version_id: "' or 1=1" })).code, 400)
})

test('client actions are rate limited', async () => {
  const { token, version } = await upTo('in_review')
  const comment = () => client(token, 'comment', { version_id: version, body: 'hi' })
  for (let i = 0; i < 10; i++) assert.equal((await comment()).code, 200)
  assert.deepEqual(await comment(), { code: 429, body: { error: 'rate_limited' } })
  await db.query(`update private.rate_limits set window_start = now() - interval '2 minutes'`)
  assert.equal((await comment()).code, 200)
  let last = 0
  for (let i = 0; i < 121; i++) last = (await client('b'.repeat(64), 'view')).code
  assert.equal(last, 429) // guessing tokens is limited by address
})

// Notifications, end to end: two editors with a device each, and Ana as the client ---

const twice = async (act: () => Promise<{ code: number }>) => (await Promise.all([act(), act()])).map(({ code }) => code)
const alerts = async (by = editor) => (await by('select kind, times from notifications order by created_at')).map((n) => `${n.kind} ${n.times}`)

test('every trigger fires once, for the owner only, also on a double tap or retry', async () => {
  await pushKey(admin)
  const phone = await browser(FCM + 'marias-phone')
  await turnOn(phone.device)
  await turnOn((await browser(FCM + 'other-editor')).device, stranger)
  const { id, token } = await upTo('brief_sent')

  await twice(() => client(token, 'approve_brief'))
  const one = await addVersion(id)
  assert.deepEqual(await twice(() => client(token, 'request_changes', { version_id: one.id, note: 'Bigger logo' })), [200, 409])
  const two = await addVersion(id)
  await client(token, 'request_changes', { version_id: two.id, note: 'Again' })
  const three = await addVersion(id)
  await client(token, 'request_changes', { version_id: three.id, note: 'Once more' })
  await editor(`update change_requests set state = 'fee_offered', fee = 777 where project_id = $1 and state = 'needs_fee'`, [id])
  assert.deepEqual(await twice(() => client(token, 'answer_fee', { accept: true, fee: 777 })), [200, 409])
  const four = await addVersion(id)
  await twice(() => client(token, 'approve_version', { version_id: four.id }))
  assert.deepEqual(await twice(() => pay(token)), [200, 409])
  for (let i = 0; i < 3; i++) await client(token, 'view') // refreshing says nothing new

  const expected = ['brief_approved', 'changes_requested', 'changes_requested', 'extra_round_requested', 'fee_accepted', 'version_approved', 'payment_sent']
  assert.deepEqual(await alerts(), expected.map((kind) => `${kind} 1`))
  assert.deepEqual(await alerts(stranger), [])
  const messages = await Promise.all(pushed.map(({ init }) => phone.open(init.body)))
  assert.deepEqual(messages.map(({ tag }) => tag), expected.map((kind) => `${id}:${kind}`))
  assert.ok(messages.every(({ path }) => path === `/projects/${id}`))
  assert.ok(pushed.every(({ url }) => url === FCM + 'marias-phone'))
})

test('a push goes out only after the action is saved', async (t) => {
  await pushKey(admin)
  await turnOn((await browser(FCM + 'phone')).device)
  const { id, token } = await upTo('brief_sent')
  const seen: string[] = []
  t.mock.method(push, 'request', async () => (seen.push(await status(id)), new Response(null, { status: 201 })))
  await client(token, 'approve_brief')
  assert.deepEqual(seen, ['brief_approved'])
})

test('comments: one alert that counts, and a repeat of the same comment is not a second one', async () => {
  const { token, version } = await upTo('in_review')
  await editor('update notifications set read_at = now()')
  const waiting = () => editor(`select times, created_at from notifications where kind = 'comment' and read_at is null`)
  const say = (body: string, rest = {}) => client(token, 'comment', { version_id: version, body, ...rest })

  const [first, again] = await Promise.all([say('Louder'), say('Louder')])
  assert.equal(first.body.id, again.body.id)
  await say('Louder', { time_ms: 5000 }) // the same words about another moment
  assert.equal((await waiting())[0].times, 2)

  // Asking for changes is its own alert, and leaves the comments as they were.
  const before = await waiting()
  await new Promise((resolve) => setTimeout(resolve, 5))
  await client(token, 'request_changes', { version_id: version, note: 'Bigger logo' })
  assert.deepEqual(await waiting(), before)
})

test('comments are pushed as one notification that counts, until it is read or turned off', async () => {
  await pushKey(admin)
  const phone = await browser(FCM + 'phone')
  const { id, token, version } = await upTo('in_review')
  await turnOn(phone.device)
  const say = (body: string) => client(token, 'comment', { version_id: version, body })
  const heard = async () => (await Promise.all(pushed.splice(0).map(({ init }) => phone.open(init.body)))).map(({ title, tag }) => `${title} ${tag}`)

  await say('One')
  await say('One') // a retry says nothing new
  await say('Two')
  assert.deepEqual(await heard(), [`Ana left a comment ${id}:comment`, `Ana left 2 comments ${id}:comment`])
  await editor('update notifications set read_at = now()')
  await say('Three')
  assert.deepEqual(await heard(), [`Ana left a comment ${id}:comment`])
  await editor(`insert into comments (project_id, version_id, body) values ($1, $2, 'My own')`, [id, version])
  await editor(`update profiles set muted = '{comment}'`)
  await say('Four')
  assert.deepEqual(await heard(), [])
})

test('revoked links, briefs taken back and deleted projects send nothing', async () => {
  await pushKey(admin)
  await turnOn((await browser(FCM + 'phone')).device)
  const mail = async (id: string) => (await editor(`select begin_client_email($1, 'brief_ready') as x`, [id]))[0].x.error
  const quiet = async (token: string) => {
    for (const [action, rest] of [['approve_brief', {}], ['comment', { body: 'Hi' }]] as const) assert.equal((await client(token, action, rest)).code, 404)
    assert.equal((await pay(token)).code, 404)
  }
  const [revoked, recalled, deleted] = [await upTo('brief_sent'), await upTo('brief_sent'), await upTo('brief_sent')]
  await editor(`update projects set client_email = 'ana@example.com'`)

  await editor('select revoke_client_link($1)', [revoked.id])
  await editor(`update projects set status = 'draft' where id = $1`, [recalled.id])
  await client(deleted.token, 'comment', { body: 'Still here' })
  assert.equal(pushed.splice(0).length, 1)
  await editor('delete from projects where id = $1', [deleted.id])
  for (const { token } of [revoked, recalled, deleted]) await quiet(token)

  assert.equal(await mail(revoked.id), 'link_missing')
  assert.equal(await mail(recalled.id), 'message_outdated')
  assert.equal(await mail(deleted.id), 'project_not_found')
  assert.deepEqual(await alerts(), []) // the deleted project's own alert went with it
  assert.equal(pushed.length, 0)
  assert.equal((await admin.rpc('take_push', { p_project: deleted.id })).data, null)
})

test('a failing push never fails the action, and is logged without the device address', async (t) => {
  await pushKey(admin)
  await turnOn((await browser(FCM + 'secret-address')).device)
  const log = t.mock.method(console, 'error', () => {})
  const { id, token } = await upTo('brief_sent')
  const request = t.mock.method(push, 'request', async (url: string) => { throw new TypeError(`error sending request for url (${url})`) })
  assert.equal((await client(token, 'approve_brief')).code, 200)
  const version = await addVersion(id)
  request.mock.mockImplementation(async () => new Response(null, { status: 503 }))
  assert.equal((await client(token, 'approve_version', { version_id: version.id })).code, 200)
  assert.deepEqual(log.mock.calls.map(({ arguments: [line] }) => line), [
    'Push through fcm.googleapis.com failed: TypeError',
    'Push through fcm.googleapis.com failed: status 503',
  ])
  assert.equal(await status(id), 'approved')
  assert.deepEqual(await alerts(), ['brief_approved 1', 'version_approved 1']) // still in the list
})

test('reading on one device tells the editor\'s other devices, not the client', async () => {
  const { token, version } = await upTo('in_review')
  await client(token, 'comment', { version_id: version, body: 'One' })
  await db.query('delete from realtime.messages')
  await stranger('update notifications set read_at = now()')
  assert.equal((await db.query('select * from realtime.messages')).rows.length, 0)
  await editor('update notifications set read_at = now()') // two rows, one message
  assert.deepEqual((await db.query('select topic, payload, private from realtime.messages')).rows, [{ topic: `editor:${MARIA}`, payload: {}, private: true }])
})

test('a double tap on Send email sends one, and a lost try can be repeated', async () => {
  const { id } = await upTo('brief_sent')
  await editor(`update projects set client_email = 'ana@example.com' where id = $1`, [id])
  const begin = async () => (await editor(`select begin_client_email($1, 'brief_ready') as x`, [id]))[0].x
  const [first, second] = await Promise.all([begin(), begin()])
  assert.equal(first.to, 'ana@example.com')
  assert.equal(second.error, 'email_sending')
  await db.query(`update client_emails set created_at = now() - interval '2 minutes'`) // the function stopped halfway
  assert.equal((await begin()).to, 'ana@example.com')
})

test('a preview can be a Google Drive file, and nothing else', async () => {
  const { id, token } = await upTo('in_review')
  const link = 'https://drive.google.com/file/d/1l_5RK28JRL19wpT22B-DY9We3TVXnnQQ/preview'
  const add = (value: string) => editor('insert into versions (project_id, preview_link) values ($1, $2) returning *', [id, value])
  const [row] = await add(link)
  assert.equal(row.number, 2)
  assert.equal(row.preview_type, 'link/drive')
  assert.equal(row.preview_path, null)
  await assert.rejects(add(link), /version_already_added/) // the same request, sent again

  const { versions } = (await client(token, 'view')).body
  assert.equal(versions[0].preview_url, link)
  assert.match(versions[1].preview_url, /^signed:/)
  assert.ok(!('preview_link' in versions[0]) && !('preview_path' in versions[0]))

  for (const bad of [
    'https://evil.example/file/d/1l_5RK28JRL19wpT22B-DY9We3TVXnnQQ/preview',
    'https://drive.google.com.evil.example/file/d/1l_5RK28JRL19wpT22B-DY9We3TVXnnQQ/preview',
    'javascript:alert(1)',
    `${link}?x=1`,
    `${link}\nhttps://evil.example`,
  ])
    await assert.rejects(add(bad), /check constraint/, bad)
  await assert.rejects(editor('insert into versions (project_id) values ($1)', [id]), /file_|versions_one_preview|not_uploaded/)
  await assert.rejects(editor('insert into versions (project_id, preview_path, preview_link) values ($1, $2, $3)', [id, await upload('previews', id), link.replace('1l_', '2l_')]), /versions_one_preview/)
  await assert.rejects(editor('update versions set preview_link = $1 where project_id = $2', [link, id]), /permission denied/)
})

test('Drive links in every shape people copy them', () => {
  const id = '1l_5RK28JRL19wpT22B-DY9We3TVXnnQQ'
  const player = `https://drive.google.com/file/d/${id}/preview`
  for (const good of [
    `https://drive.google.com/file/d/${id}/view?usp=sharing`,
    ` https://drive.google.com/file/d/${id}/view?usp=drive_link `,
    `drive.google.com/file/d/${id}`,
    `https://drive.google.com/file/u/1/d/${id}/edit`,
    `https://drive.google.com/open?id=${id}&usp=drive_copy`,
    `https://drive.google.com/uc?export=download&id=${id}`,
  ])
    assert.equal(drivePreview(good), player, good)
  assert.equal(drivePreview(`https://drive.google.com/file/d/${id}/view?resourcekey=0-abc_D`), `${player}?resourcekey=0-abc_D`)
  for (const bad of ['', 'hello', `https://drive.google.com/drive/folders/${id}`, `https://docs.google.com/document/d/${id}/edit`, `https://evil.example/file/d/${id}/view`, `https://drive.google.com@evil.example/file/d/${id}/view`]) {
    assert.equal(drivePreview(bad), undefined, bad)
    assert.ok(driveError(bad))
  }
})
