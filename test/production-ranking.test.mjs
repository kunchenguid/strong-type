import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'
import { getPlatformProxy } from 'wrangler'
import worker from '../src/worker.ts'

// Intent: the captain chose to build the release leaderboard with the gate closed. The
// production Worker must refuse ranking unless the database gate is open and a managed key is set.
const managedKey = 'k'.repeat(32)
const origin = 'https://strongtype.example'

test('production Worker ranks only behind the database gate and the managed key', async t => {
  const platform = await getPlatformProxy({ persist: false })
  t.after(() => platform.dispose())
  const db = platform.env.DB
  for (const file of (await readdir('migrations')).sort()) {
    const sql = await readFile(`migrations/${file}`, 'utf8')
    await db.batch(sql.split(';').filter(s => s.trim()).map(s => db.prepare(s)))
  }
  const env = { DB: db, RANKING_KEY: managedKey }
  const call = (path, init, source = env) => worker.fetch(new Request(`${origin}${path}`, init), source)
  const post = (path, data, source = env) => {
    const body = JSON.stringify(data)
    return call(`/api/${path}`, {
      method: 'POST', body, headers: { origin, 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(body)) },
    }, source)
  }

  assert.deepEqual(await (await call('/api/status')).json(), { version: 1, ranking: false })
  assert.equal((await post('start', {})).status, 503)
  assert.equal((await call('/api/board')).status, 503)

  await db.prepare('UPDATE ranking_gate SET enabled=1').run()
  assert.deepEqual(await (await call('/api/status')).json(), { version: 1, ranking: true })
  assert.equal((await post('start', {}, { DB: db })).status, 503, 'no key fails closed')
  assert.equal((await call('/api/board', undefined, { DB: db, RANKING_KEY: 'short' })).status, 503, 'short key fails closed')

  const start = await post('start', {})
  assert.equal(start.status, 200)
  const { ticket } = await start.json()
  assert.match(ticket, /^[^.]+:[^.]+\.\d+\.[^.]+\.[a-f0-9]{64}$/)
  assert.deepEqual(await (await call('/api/board')).json(), [])

  assert.equal((await call('/api/rankings')).status, 404)
  assert.equal((await call('/api/status', { method: 'POST' })).status, 405)
})
