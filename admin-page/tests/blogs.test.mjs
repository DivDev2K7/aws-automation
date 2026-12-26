import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createApi } from '../server/api.mjs'
import { PRACTICE_LOGINS, createPracticeDb } from '../server/practice.mjs'
import { findProblems, readingMinutes, slugOf, tidyBlog } from '../src/blog/content.js'
import { checkIndex, checkStory, withLive } from '../../main-website/src/journal/check.js'

const BUILT_IN = 'read-the-error-message-twice'
const BLOG = { title: 'Hello cloud', dek: 'A first look.', author: 'Asha', topic: 'cloud', tags: ['aws'], body: [{ type: 'text', text: 'One.\n\nTwo.' }] }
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
const at = (b) => `/api/blogs/${b.slug}?version=${encodeURIComponent(b.version)}`
const live = async () => (await ask(null, 'GET', '/journal-live/index.json')).body
const story = (slug) => ask(null, 'GET', `/journal-live/stories/${slug}.json`)

test('tidying: paragraphs split, empty and unknown blocks go, tags do not repeat', () => {
  const b = tidyBlog({ title: '  A   b ', tags: ['AWS', 'aws', ' '], body: [{ type: 'text', text: 'One\nline\r\n\r\n\r\nTwo' }, { type: 'heading', text: ' ' }, { type: 'script', text: 'x' }, null, { type: 'list', items: ['a', '', 'b'] }], evil: 1 })
  assert.deepEqual(b, { title: 'A b', dek: '', author: '', topic: '', tags: ['aws'], body: [{ type: 'text', text: 'One line' }, { type: 'text', text: 'Two' }, { type: 'list', items: ['a', 'b'] }] })
  assert.equal(slugOf('Café & “Ünïcode” 101!'), 'cafe-unicode-101')
  assert.equal(slugOf('नमस्ते'), 'blog')
  assert.equal(readingMinutes([{ text: 'word '.repeat(900) }]), 5)
})

test('a draft needs a title; publishing needs everything', () => {
  const topics = [{ id: 'cloud' }]
  assert.deepEqual(Object.keys(findProblems(tidyBlog({ title: 'x' }), topics, false)), [])
  assert.deepEqual(Object.keys(findProblems(tidyBlog({}), topics, true)), ['title', 'dek', 'author', 'topic', 'body'])
  assert.deepEqual(findProblems(tidyBlog(BLOG), topics, true), {})
})

test('visitors and members cannot use the editor, editorial can', async () => {
  for (const [method, url] of [['GET', '/api/blogs'], ['GET', '/api/blogs/x'], ['POST', '/api/blogs'], ['PATCH', '/api/blogs/x'], ['DELETE', '/api/blogs/x'], ['POST', '/api/media'], ['GET', '/api/media/hall']])
    assert.equal((await ask(null, method, url, method === 'GET' ? undefined : {})).status, 401, url)
  assert.equal((await ask(editor, 'GET', '/api/blogs')).status, 200)
  assert.equal((await ask(null, 'POST', '/journal-live/index.json', {})).status, 404)
})

test('drafts stay private; the website changes only on publish; an old copy cannot overwrite', async () => {
  let { body: b, status } = await ask(editor, 'POST', '/api/blogs', { action: 'draft', content: BLOG })
  assert.deepEqual([status, b.slug, b.live], [200, 'hello-cloud', false])
  assert.equal((await story('hello-cloud')).status, 404)
  assert.deepEqual((await live()).stories, [])
  const old = b
  ;({ body: b } = await ask(admin, 'PATCH', at(b), { action: 'publish', content: BLOG }))
  assert.equal((await ask(editor, 'PATCH', at(old), { action: 'draft', content: BLOG })).status, 409)
  assert.equal((await story('hello-cloud')).body.body.length, 2)
  ;({ body: b } = await ask(editor, 'PATCH', at(b), { action: 'draft', content: { ...BLOG, title: 'Changed' } }))
  assert.equal(b.changed, true)
  assert.equal((await story('hello-cloud')).body.title, 'Hello cloud')
  ;({ body: b } = await ask(editor, 'PATCH', at(b), { action: 'publish', content: { ...BLOG, title: 'Changed' } }))
  assert.deepEqual([b.changed, (await story('hello-cloud')).body.title], [false, 'Changed'])
  assert.ok(!/@example|updated_by/.test(JSON.stringify(await live())))
  ;({ body: b } = await ask(editor, 'PATCH', at(b), { action: 'unpublish' }))
  assert.deepEqual([b.live, b.content.title, (await story('hello-cloud')).status], [false, 'Changed', 404])
  assert.equal((await ask(editor, 'DELETE', at(b), {})).status, 200)
  assert.equal((await ask(editor, 'GET', '/api/blogs/hello-cloud')).status, 404)
})

test('the same title gets its own address, never a built-in one', async () => {
  const post = async (title) => (await ask(admin, 'POST', '/api/blogs', { action: 'draft', content: { title } })).body.slug
  assert.deepEqual([await post('Same'), await post('Same!'), await post('Read the error message twice')], ['same', 'same-2', BUILT_IN + '-2'])
})

test('all 12 built-in stories open and could be published again unchanged', async () => {
  const { body } = await ask(editor, 'GET', '/api/blogs')
  const built = body.blogs.filter((b) => b.original)
  assert.equal(built.length, 12)
  for (const { slug } of built) {
    const { body: b } = await ask(editor, 'GET', '/api/blogs/' + slug)
    assert.deepEqual(findProblems(b.content, body.topics, true), {}, slug)
    assert.deepEqual(tidyBlog(b.content), b.content)
    assert.deepEqual([b.content.title, b.content.dek], [built.find((s) => s.slug === slug).title, JSON.parse(readFileSync(new URL(`../../main-website/public/journal-data/stories/${slug}.json`, import.meta.url))).dek])
  }
})

test('a built-in story can be replaced and brought back, and the Journal accepts what we send', async () => {
  const { body: b } = await ask(editor, 'GET', '/api/blogs/' + BUILT_IN)
  const { body: saved } = await ask(editor, 'POST', '/api/blogs', { action: 'publish', slug: BUILT_IN, content: { ...b.content, title: 'New words' } })
  const { body: sent } = await story(BUILT_IN)
  assert.equal(sent.date, '2026-12-10')
  assert.equal(checkStory(sent, BUILT_IN).title, 'New words')
  await ask(editor, 'POST', '/api/blogs', { action: 'publish', content: BLOG })
  const own = { issues: [{ slug: 'i', title: 'I', date: '2026-01-01' }], topics: [], media: {}, stories: [{ slug: 'z', title: 'Z', date: '2026-12-01' }, { slug: BUILT_IN, title: 'Old', date: '2026-11-01', print: { issue: 'i', page: 2 } }] }
  const joined = checkIndex(withLive(own, await live()))
  assert.deepEqual(joined.stories.map((s) => s.title), ['Hello cloud', 'Z', 'New words'])
  assert.equal(joined.stories[2].print.issue, 'i')
  assert.equal((await ask(editor, 'POST', '/api/blogs', { action: 'draft', slug: BUILT_IN, content: BLOG })).status, 409)
  await ask(editor, 'DELETE', at(saved), {})
  assert.equal((await story(BUILT_IN)).status, 404)
})

test('pictures: only real ones, only known ones, and they need a description', async () => {
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20)]).toString('base64')
  const svg = Buffer.from('<svg onload="alert(1)">').toString('base64')
  const size = { width: 10, height: 10 }
  for (const bad of [{ data: svg, small: svg }, { data: jpg, small: svg }, {}]) assert.equal((await ask(editor, 'POST', '/api/media', { ...bad, ...size })).status, 400)
  assert.equal((await ask(editor, 'POST', '/api/media', { data: jpg, small: jpg, width: 0, height: 1 })).status, 400)
  const { id } = (await ask(editor, 'POST', '/api/media', { data: jpg, small: jpg, ...size })).body
  const blog = { ...BLOG, title: 'Pictures', image: id }
  assert.match((await ask(editor, 'POST', '/api/blogs', { action: 'publish', content: blog })).body.error, /Describe/)
  for (const image of ['nope', '00000000-0000-4000-8000-000000000000', '__proto__']) assert.equal((await ask(editor, 'POST', '/api/blogs', { action: 'draft', content: { ...BLOG, image } })).status, 400, image)
  assert.equal((await ask(editor, 'POST', '/api/blogs', { action: 'publish', content: { ...blog, imageAlt: 'A cloud' } })).status, 200)
  const media = checkIndex(withLive({ issues: [{ slug: 'i', title: 'I', date: '2026-01-01' }], stories: [], media: {} }, await live())).media[id]
  assert.deepEqual([media.alt, media.width], ['A cloud', 10])
  for (const url of [media.src, media.small]) assert.deepEqual(((r) => [r.status, r.type, r.bytes.length])(await ask(null, 'GET', url)), [200, 'image/jpeg', 24])
  for (const url of ['/journal-live/media/hall', '/journal-live/media/..', '/journal-live/stories/..%2f.json', '/api/media/__proto__']) assert.equal((await ask(editor, 'GET', url)).status, 404, url)
  assert.equal((await ask(editor, 'GET', '/api/media/hall')).type, 'image/webp')
})
