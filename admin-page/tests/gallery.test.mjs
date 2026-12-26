import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { createApi } from '../server/api.mjs'
import { PRACTICE_LOGINS, createPracticeDb } from '../server/practice.mjs'

let db, api, admin, editor
before(async () => {
  db = await createPracticeDb()
  api = createApi({ members: db, studio: db, secret: 's'.repeat(32), practiceLogins: PRACTICE_LOGINS })
  const logIn = async (practice) => (await api.handle({ method: 'POST', url: '/api/login', headers: { host: 'a', origin: 'http://a' }, body: JSON.stringify({ practice }) })).cookie.split(';')[0]
  admin = await logIn('admin')
  editor = await logIn('editorial')
})
after(() => db.close())
const ask = (cookie, method, url, body) => api.handle({ method, url, body: body && JSON.stringify(body), headers: { host: 'a', origin: 'http://a', cookie: cookie ?? '' } })
const photo = (n) => {
  const text = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, n]), Buffer.alloc(20)]).toString('base64')
  return { data: text, small: text }
}
const live = async () => (await ask(null, 'GET', '/gallery-live/index.json')).body
const wall = async () => (await ask(admin, 'GET', '/api/gallery')).body

test('only admins can change the wall', async () => {
  for (const [method, url] of [['GET', '/api/gallery'], ['GET', '/api/gallery/00'], ['POST', '/api/gallery'], ['PUT', '/api/gallery/00'], ['DELETE', '/api/gallery/00']]) {
    const body = method === 'GET' ? undefined : photo(1)
    assert.equal((await ask(null, method, url, body)).status, 401, url)
    assert.equal((await ask(editor, method, url, body)).status, 403, url)
  }
  assert.equal((await ask(null, 'POST', '/gallery-live/index.json', {})).status, 404)
  assert.deepEqual(await live(), { replaced: {}, added: [] })
})

test('replace a built-in photo, replace it again, and bring the original back', async () => {
  const { body: first } = await ask(admin, 'PUT', '/api/gallery/05', photo(1))
  assert.deepEqual((await live()).replaced, { 5: first.id })
  assert.equal((await ask(admin, 'PUT', '/api/gallery/05', photo(2))).status, 409) // a screen from before the change
  const { body: second } = await ask(admin, 'PUT', '/api/gallery/' + first.id, photo(2))
  assert.notEqual(second.id, first.id)
  assert.equal((await ask(admin, 'PUT', '/api/gallery/' + first.id, photo(3))).status, 409)
  assert.equal((await ask(null, 'GET', `/gallery-live/${second.id}-s`)).bytes[3], 2)
  assert.deepEqual((await wall()).tiles[5], { id: second.id, kind: 'replaced' })
  assert.equal((await ask(admin, 'DELETE', '/api/gallery/' + second.id, {})).status, 200)
  assert.deepEqual((await wall()).tiles[5], { id: '05', kind: 'original' })
  assert.equal((await ask(admin, 'DELETE', '/api/gallery/05', {})).status, 409)
})

test('added photos go last, keep their order when replaced, and stop when the wall is full', async () => {
  const add = async (n) => (await ask(admin, 'POST', '/api/gallery', photo(n))).body.id
  const [a, b] = [await add(1), await add(2)]
  const { body: { id: a2 } } = await ask(admin, 'PUT', '/api/gallery/' + a, photo(3))
  assert.deepEqual((await live()).added, [a2, b])
  assert.deepEqual([(await wall()).tiles.length, (await wall()).room], [64, 68])
  await db.query(`insert into gallery_photos (type, data, small, added_by) select 'image/jpeg', 'x', 'x', 't' from generate_series(1, 68)`)
  assert.equal((await wall()).room, 0)
  assert.match((await ask(admin, 'POST', '/api/gallery', photo(4))).body.error, /full at 132/)
  assert.equal((await ask(admin, 'PUT', '/api/gallery/00', photo(4))).status, 200) // replacing still works
})

test('files that are not pictures, and strange addresses, are refused', async () => {
  const svg = Buffer.from('<svg onload="alert(1)">').toString('base64')
  for (const bad of [{}, { data: svg, small: svg }, { ...photo(1), small: svg }]) {
    assert.equal((await ask(admin, 'POST', '/api/gallery', bad)).status, 400)
    assert.equal((await ask(admin, 'PUT', '/api/gallery/01', bad)).status, 400)
  }
  for (const url of ['/gallery-live/05', '/gallery-live/', '/gallery-live/..%2f..', '/gallery-live/__proto__', '/api/gallery/99', '/api/gallery/..%2f00']) assert.equal((await ask(admin, 'GET', url)).status, 404, url)
  assert.equal((await ask(admin, 'GET', '/api/gallery/00')).type, 'image/webp')
})
