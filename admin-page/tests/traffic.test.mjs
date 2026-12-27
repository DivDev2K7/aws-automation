import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { createApi } from '../server/api.mjs'
import { PRACTICE_LOGINS, createPracticeDb } from '../server/practice.mjs'
import { plural } from '../src/plural.js'

let db, api, admin, editor, clockMs

before(async () => {
  clockMs = Date.UTC(2026, 6, 15, 10, 0, 0) // 2026-07-15 15:30 IST
  db = await createPracticeDb()
  api = createApi({
    members: db,
    studio: db,
    secret: 's'.repeat(32),
    practiceLogins: PRACTICE_LOGINS,
    trafficNow: () => new Date(clockMs),
  })
  const logIn = async (practice) =>
    (
      await api.handle({
        method: 'POST',
        url: '/api/login',
        headers: { host: 'a', origin: 'http://a' },
        body: JSON.stringify({ practice }),
      })
    ).cookie.split(';')[0]
  admin = await logIn('admin')
  editor = await logIn('editorial')
})

after(() => db.close())

const ask = (cookie, method, url, body, extraHeaders = {}) =>
  api.handle({
    method,
    url,
    body: typeof body === 'string' ? body : body && JSON.stringify(body),
    headers: { host: 'a', origin: 'http://a', cookie: cookie ?? '', ...extraHeaders },
  })

test('plural formats quiz, photo, blog, and event cleanly', () => {
  assert.equal(plural(0, 'quiz'), '0 quizzes')
  assert.equal(plural(1, 'quiz'), '1 quiz')
  assert.equal(plural(2, 'quiz'), '2 quizzes')
  assert.equal(plural(0, 'saved quiz'), '0 saved quizzes')
  assert.equal(plural(0, 'photo'), '0 photos')
  assert.equal(plural(1, 'photo'), '1 photo')
  assert.equal(plural(0, 'blog'), '0 blogs')
  assert.equal(plural(1, 'blog'), '1 blog')
  assert.equal(plural(0, 'event'), '0 events')
  assert.equal(plural(1, 'event'), '1 event')
})

test('only admins can read traffic analytics', async () => {
  assert.equal((await ask(null, 'GET', '/api/traffic?days=30')).status, 401)
  assert.equal((await ask(editor, 'GET', '/api/traffic?days=30')).status, 403)
  assert.equal((await ask(admin, 'GET', '/api/traffic?days=14')).status, 400)
  const ok = await ask(admin, 'GET', '/api/traffic?days=30')
  assert.equal(ok.status, 200)
  assert.equal(ok.body.days, 30)
  assert.equal(ok.body.totals.visits, 0)
  assert.equal(ok.body.hasEarlier, false)
})

test('hit endpoint records valid pageviews, rejects bad inputs, and aggregates IST totals + earlier comparison', async () => {
  // Reject unknown pages, bad slugs, and oversized bodies
  assert.equal((await ask(null, 'POST', '/traffic-live/hit', { page: 'secret-page', source: 'direct', device: 'desktop', visit: true })).status, 400)
  assert.equal((await ask(null, 'POST', '/traffic-live/hit', { page: 'journal/bad slug!', source: 'direct', device: 'desktop', visit: true })).status, 400)
  assert.equal((await ask(null, 'POST', '/traffic-live/hit', { page: 'home', source: 'direct', device: 'desktop', extra: 'x'.repeat(1100), visit: true })).status, 413)

  // Earliest day (60 days ago) so full previous 30-day window exists, plus a hit 35 days ago
  clockMs = Date.UTC(2026, 6, 15, 10, 0, 0) - 60 * 86400000
  assert.equal(
    (await ask(null, 'POST', '/traffic-live/hit', { page: 'home', source: 'direct', device: 'desktop', visit: true })).status,
    204
  )
  clockMs = Date.UTC(2026, 6, 15, 10, 0, 0) - 35 * 86400000
  assert.equal(
    (await ask(null, 'POST', '/traffic-live/hit', { page: 'home', source: 'google', device: 'phone', visit: true })).status,
    204
  )

  // Current 30-day window
  clockMs = Date.UTC(2026, 6, 15, 10, 0, 0) // 15:30 IST -> hour 15
  assert.equal(
    (await ask(null, 'POST', '/traffic-live/hit', { page: 'home', source: 'instagram', device: 'phone', visit: true })).status,
    204
  )
  assert.equal(
    (await ask(null, 'POST', '/traffic-live/hit', { page: 'journal/one-to-do-app-three-ways', source: 'instagram', device: 'phone', visit: false })).status,
    204
  )
  assert.equal(
    (await ask(null, 'POST', '/traffic-live/hit', { page: 'team', source: 'direct', device: 'desktop', visit: true })).status,
    204
  )

  const res = await ask(admin, 'GET', '/api/traffic?days=30')
  assert.equal(res.status, 200)
  assert.equal(res.body.totals.visits, 2)
  assert.equal(res.body.totals.views, 3)
  assert.equal(res.body.totals.pagesPerVisit, 1.5)
  assert.equal(res.body.totals.phoneShare, 50)
  assert.equal(res.body.hasEarlier, true)
  assert.equal(res.body.previous.visits, 1)

  const ig = res.body.sources.find((s) => s.id === 'instagram')
  assert.equal(ig.visits, 1)

  const hr15 = res.body.hours.find((h) => h.hour === 15)
  assert.equal(hr15.visits, 2)
})

test('hit endpoint enforces 600 requests/minute in-memory rate limit', async () => {
  clockMs += 65_000 // Fresh 1-minute window
  for (let i = 0; i < 600; i++) {
    const r = await ask(null, 'POST', '/traffic-live/hit', { page: 'home', source: 'direct', device: 'desktop', visit: false })
    assert.equal(r.status, 204)
  }
  const blocked = await ask(null, 'POST', '/traffic-live/hit', { page: 'home', source: 'direct', device: 'desktop', visit: false })
  assert.equal(blocked.status, 429)
})
