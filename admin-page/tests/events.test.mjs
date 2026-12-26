import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { createApi } from '../server/api.mjs'
import { PRACTICE_LOGINS, createPracticeDb } from '../server/practice.mjs'
import { findProblems, fromSite, tidyEvent, toSite } from '../src/events/content.js'
import { events as builtIn } from '../../main-website/src/events/events-data.js'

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
const live = async () => (await ask(null, 'GET', '/events-live/index.json')).body.events
const put = (book, events) => ask(admin, 'PUT', '/api/events' + (book.version ? '?version=' + encodeURIComponent(book.version) : ''), { events })
const NEW = { title: 'Cloud Day', day: '1st Jan', venue: 'Hall', points: ['Talks'] }

test('the built-in events survive the form unchanged', () => {
  for (const [i, e] of builtIn.entries()) {
    const kept = fromSite(e, i)
    assert.deepEqual(toSite(tidyEvent(kept)), e)
    assert.deepEqual(findProblems(kept), {})
  }
  assert.deepEqual(builtIn.map((e, i) => fromSite(e, i).online), [true, true, true, true, false, false])
})

test('only admins can use the events screen', async () => {
  for (const [method, body] of [['GET'], ['PUT', { events: [NEW] }]]) {
    assert.equal((await ask(null, method, '/api/events', body)).status, 401)
    assert.equal((await ask(editor, method, '/api/events', body)).status, 403)
  }
  assert.equal((await ask(null, 'PUT', '/events-live/index.json', {})).status, 404)
  assert.equal((await ask(null, 'GET', '/events-live/other')).status, 404)
  assert.equal(await live(), null)
})

test('add, change, reorder and remove; an old screen cannot overwrite; the website gets the same list', async () => {
  const { body: first } = await ask(admin, 'GET', '/api/events')
  assert.deepEqual([first.events.length, first.version], [6, null])
  const { body: second } = await put(first, [...first.events, NEW])
  assert.match(second.events[6].id, /^[\da-f-]{36}$/)
  assert.equal((await put(first, [NEW])).status, 409)
  assert.deepEqual((await live()).slice(0, 6), builtIn)
  assert.deepEqual((await live())[6].people, [['Venue', 'Hall']])
  const { body: third } = await put(second, [second.events[6], ...second.events.slice(1, 6)])
  assert.equal((await put(second, [NEW])).status, 409)
  assert.deepEqual((await live()).map((e) => e.title), ['Cloud Day', ...builtIn.slice(1).map((e) => e.title)])
  assert.equal(third.originals.length, 6)
})

test('bad lists and missing posters are refused', async () => {
  const { body: book } = await ask(admin, 'GET', '/api/events')
  const poster = { id: '00000000-0000-4000-8000-000000000000', alt: 'x' }
  for (const bad of [undefined, [], 'x', [null], [{ ...NEW, day: ' ' }], [{ ...NEW, points: [] }], Array(21).fill(NEW), [{ ...NEW, poster }], [{ ...NEW, poster: { ...poster, alt: '' } }]]) assert.equal((await put(book, bad)).status, 400)
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20)]).toString('base64')
  const { id } = (await ask(admin, 'POST', '/api/media', { data: jpg, small: jpg, width: 30, height: 40 })).body
  const { body: saved } = await put(book, [{ ...NEW, id: 'a', poster: { id, alt: 'Poster' } }, { ...NEW, id: 'a' }])
  assert.notEqual(saved.events[0].id, saved.events[1].id)
  assert.deepEqual((await live())[0].poster, { src: '/journal-live/media/' + id, alt: 'Poster', width: 30, height: 40 })
  assert.ok(!/@example/.test(JSON.stringify(await live())))
})
