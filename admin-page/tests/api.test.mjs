import test, { after, before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { createApi } from '../server/api.mjs'
import { createPracticeDb } from '../server/practice.mjs'

const SECRET = 's'.repeat(32)
const QUESTION = { topic: 'Compute', difficulty: 'easy', text: 'What is EC2?', options: ['A server', 'A file'], answer: 0, marks: 5 }
const QUIZ = { title: 'Quiz', type: 'proctored', minutes: 20, rules: {}, questions: [QUESTION], status: 'draft' }
let db, server, base

// Stands in for Google: the "credential" is the confirmed email.
const make = (change) =>
  createApi({ members: db, studio: db, secret: SECRET, googleClientId: 'club', async verifyGoogle(c) { if (!c) throw new Error('bad'); return { email: c } }, ...change })

before(async () => {
  db = await createPracticeDb()
  server = http.createServer(make().middleware).listen(0, '127.0.0.1')
  await new Promise((r) => server.on('listening', r))
  base = `http://127.0.0.1:${server.address().port}`
})
after(async () => { server.close(); await db.close() })
beforeEach(() => db.exec(`delete from questions; delete from quizzes; update users set is_active = true, role = 'admin' where id = 1`))

async function ask(cookie, method, path, body, headers = {}) {
  const res = await fetch(base + '/api' + path, { method, headers: { origin: base, cookie: cookie ?? '', ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) })
  return { status: res.status, body: await res.json(), set: res.headers.get('set-cookie') }
}
const logIn = async (email) => (await ask(null, 'POST', '/login', { credential: email })).set.split(';')[0]

test('only active admins and editorial members can log in', async () => {
  const admin = await ask(null, 'POST', '/login', { credential: 'ADMIN@example.com' })
  assert.deepEqual(admin.body.person, { name: 'Demo Admin', email: 'admin@example.com', role: 'admin' })
  assert.match(admin.set, /HttpOnly; SameSite=Strict/)
  assert.equal((await ask(null, 'POST', '/login', { credential: 'editor@example.com' })).body.person.role, 'editorial')
  for (const email of ['member@example.com', 'former@example.com', 'stranger@example.com']) {
    const { status, set } = await ask(null, 'POST', '/login', { credential: email })
    assert.deepEqual([status, set], [403, null], email)
  }
  assert.equal((await ask(null, 'POST', '/login', {})).status, 401)
  assert.equal((await ask(null, 'POST', '/login', { practice: 'admin' })).status, 401)
})

test('visitors and editorial cannot reach questions, quizzes or members', async () => {
  const editor = await logIn('editor@example.com')
  for (const [method, path] of [['GET', '/questions'], ['POST', '/questions'], ['PATCH', '/questions/1'], ['DELETE', '/questions/1'], ['GET', '/quizzes'], ['POST', '/quizzes'],
    ['PATCH', '/quizzes/1'], ['DELETE', '/quizzes/1'], ['GET', '/members'], ['PUT', '/members/3']]) {
    const body = method === 'GET' ? undefined : {}
    assert.equal((await ask(null, method, path, body)).status, 401, `${method} ${path}`)
    assert.equal((await ask(editor, method, path, body)).status, 403, `${method} ${path}`)
  }
})

test('the summary counts everything for admins, and only the blog for editorial', async () => {
  assert.equal((await ask(null, 'GET', '/summary')).status, 401)
  const admin = await logIn('admin@example.com')
  const { body: empty } = await ask(admin, 'GET', '/summary')
  assert.deepEqual(empty.quiz, { questions: 0, drafts: 0, published: 0, sample: null })
  assert.deepEqual([empty.gallery.photos, empty.gallery.tiles.length, empty.event.count, empty.blog.drafts], [62, 4, 6, 0])
  assert.ok(empty.blog.live > 0 && empty.blog.latest.title)
  await ask(admin, 'POST', '/questions', [QUESTION])
  await ask(admin, 'POST', '/quizzes', QUIZ)
  const { body: full } = await ask(admin, 'GET', '/summary')
  assert.deepEqual(full.quiz, { questions: 1, drafts: 1, published: 0, sample: { text: 'What is EC2?', options: ['A server', 'A file'] } })
  assert.deepEqual(Object.keys((await ask(await logIn('editor@example.com'), 'GET', '/summary')).body), ['blog'])
})

test('changed, expired and foreign logins are refused', async () => {
  const cookie = await logIn('admin@example.com')
  assert.equal((await ask(cookie, 'GET', '/members')).status, 200)
  const [text, mark] = cookie.split('=')[1].split('.')
  const forged = Buffer.from(JSON.stringify({ email: 'admin@example.com', until: Date.now() + 9e9 })).toString('base64url')
  for (const value of [`${forged}.${mark}`, `${text}.`, text, `${text}.x`, '.']) assert.equal((await ask('studio_session=' + value, 'GET', '/members')).status, 401)
  const real = Date.now
  Date.now = () => real() + 13 * 3600_000
  try { assert.equal((await ask(cookie, 'GET', '/members')).status, 401) } finally { Date.now = real }
  for (const headers of [{ origin: 'https://evil.example' }, { origin: 'null' }, { origin: '' }]) assert.equal((await ask(cookie, 'POST', '/questions', [QUESTION], headers)).status, 403)
  assert.throws(() => make({ secret: 'short' }), /32 characters/)
})

test('losing the role on the club site works at once', async () => {
  const cookie = await logIn('admin@example.com')
  await db.query(`update users set role = 'member' where id = 1`)
  assert.equal((await ask(cookie, 'GET', '/questions')).status, 401)
  assert.equal((await ask(cookie, 'GET', '/session')).body.person, null)
})

test('questions: add, change, delete, repeats and bad input', async () => {
  const me = await logIn('admin@example.com')
  const { body: [q] } = await ask(me, 'POST', '/questions', [QUESTION])
  assert.deepEqual(q, { id: q.id, ...QUESTION })
  assert.equal((await ask(me, 'POST', '/questions', [QUESTION])).status, 409)
  assert.equal((await ask(me, 'PATCH', '/questions/' + q.id, { ...QUESTION, marks: 9 })).body.marks, 9)
  for (const body of [[], {}, [null], [{ topic: 'x' }], [{ ...QUESTION, text: 'b', answer: 7 }], '{bad']) assert.equal((await ask(me, 'POST', '/questions', body)).status, 400)
  assert.equal((await ask(me, 'DELETE', '/questions/' + q.id, {})).status, 200)
  assert.equal((await ask(me, 'DELETE', '/questions/' + q.id, {})).status, 409)
  assert.equal((await ask(me, 'DELETE', "/questions/1'%20or%20true", {})).status, 400)
})

test('quizzes: an old copy cannot overwrite a newer one, and published ones are locked', async () => {
  const me = await logIn('admin@example.com')
  const { body: first } = await ask(me, 'POST', '/quizzes', QUIZ)
  const at = (quiz) => `/quizzes/${quiz.id}?version=${encodeURIComponent(quiz.updated_at)}`
  const { body: second } = await ask(me, 'PATCH', at(first), { ...QUIZ, status: 'published' })
  assert.equal(second.status, 'published')
  assert.equal((await ask(me, 'PATCH', at(first), QUIZ)).status, 409)
  assert.match((await ask(me, 'PATCH', at(second), QUIZ)).body.error, /already published/)
  assert.deepEqual((await ask(me, 'GET', '/quizzes')).body, [second])
  assert.equal((await ask(me, 'DELETE', at(first), {})).status, 409)
  assert.equal((await ask(me, 'DELETE', at(second), {})).status, 200)
})

test('members: private columns stay private, and editorial can be given and taken away', async () => {
  const me = await logIn('admin@example.com')
  const { body } = await ask(me, 'GET', '/members')
  assert.equal(body.length, 4)
  assert.ok(!/never-send-this|password|phone|google/.test(JSON.stringify(body)))
  assert.deepEqual((await ask(me, 'PUT', '/members/3', { role: 'editorial' })).body, { role: 'editorial' })
  const member = await logIn('member@example.com')
  assert.equal((await ask(member, 'GET', '/session')).body.person.role, 'editorial')
  assert.equal((await ask(member, 'PUT', '/members/3', { role: 'editorial' })).status, 403)
  await ask(me, 'PUT', '/members/3', { role: 'member' })
  assert.equal((await ask(member, 'GET', '/session')).body.person, null)
  assert.equal((await ask(me, 'PUT', '/members/3', { role: 'admin' })).status, 400)
  assert.equal((await ask(me, 'PUT', '/members/1', { role: 'member' })).status, 409)
  assert.equal((await ask(me, 'PUT', '/members/99', { role: 'member' })).status, 404)
})

test('a database that cannot be reached gives a clear message and no details', async () => {
  const members = { query: async () => { throw Object.assign(new Error('connect to secret-host'), { code: 'ECONNREFUSED' }) } }
  const reply = await make({ members }).handle({ method: 'POST', url: '/api/login', headers: { host: 'a', origin: 'http://a' }, body: '{"credential":"admin@example.com"}' })
  assert.equal(reply.status, 503)
  assert.ok(!/secret-host/.test(JSON.stringify(reply.body)))
})
