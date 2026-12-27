// Checks the blog editor and that published blogs reach the Journal, using the real server code on a local database.
// Needs the admin page on port 4209 (`npm run demo` in admin-page/) and the built website (`npm run preview -- --port 4208`).
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createApi } from '../../admin-page/server/api.mjs'
import { PRACTICE_LOGINS, createPracticeDb } from '../../admin-page/server/practice.mjs'

const ADMIN = 'http://127.0.0.1:4209/studio-k7m4p9x2q8.html'
const SITE = process.env.SITE_TEST_URL || 'http://127.0.0.1:4208'
const PHOTO = new URL('../public/journal-data/media/speaker.webp', import.meta.url)
const { fileURLToPath } = await import('node:url')

async function open(browser, { viewport = { width: 1280, height: 800 }, role = 'editorial', option = 'New blog', ...options } = {}) {
  const db = await createPracticeDb()
  const api = createApi({ members: db, studio: db, secret: 'x'.repeat(32), practiceLogins: PRACTICE_LOGINS })
  const net = { down: false }
  let cookie = ''
  const context = await browser.newContext({ viewport, ...options })
  await context.route((url) => /^\/(api|journal-live)\//.test(url.pathname), async (route) => {
    const req = route.request()
    const { pathname, search } = new URL(req.url())
    if (net.down && !/session|login/.test(pathname)) return route.abort('failed')
    const reply = await api.handle({ method: req.method(), url: pathname + search, body: req.postData(), headers: { host: 'studio', origin: 'http://studio', cookie } })
    if (reply.cookie) cookie = reply.cookie.split(';')[0]
    return route.fulfill({ status: reply.status, contentType: reply.type ?? 'application/json', body: reply.bytes ?? JSON.stringify(reply.body) })
  })
  const errors = []
  context.on('page', (p) => {
    p.setDefaultTimeout(12000)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && errors.push(m.text()))
  })
  const page = await context.newPage()
  await page.goto(ADMIN)
  await page.getByTestId('any-login').click()
  await page.getByTestId('login-' + role).click()
  await page.getByTestId('open-cards').click()
  await choose(page, option)
  return { page, context, db, net, done: async () => { assert.deepEqual(errors, []); await context.close(); await db.close() } }
}
const stage = (page, name) => page.waitForFunction((s) => document.querySelector('[data-testid=dashboard]')?.dataset.stage === s, name)
async function choose(page, option) {
  await stage(page, 'ready')
  await page.getByTestId('studio-card').filter({ hasText: 'Upload a blog' }).click({ force: true })
  await stage(page, 'open')
  await page.getByRole('button', { name: option, exact: true }).click()
  await page.getByTestId('card-continue').click()
  await page.getByTestId('blog-studio').waitFor()
}
const button = (page, name) => page.getByRole('button', { name, exact: true })
const says = (page, text) => page.getByTestId('blog-message').getByText(text, { exact: true }).waitFor()
const state = (page, text) => page.getByTestId('blog-state').getByText(text, { exact: true }).waitFor()
const twice = async (page, first, second) => { await button(page, first).click(); await button(page, second).click() }
const overflows = (page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
async function fill(page, title) {
  await page.getByLabel('Title').fill(title)
  await page.getByLabel('Summary').fill('What we learned.')
  await page.getByLabel('Topic').selectOption('cloud')
  await page.getByLabel('Text', { exact: true }).first().fill('First *paragraph*.\n\nSecond with `code` and [a link](https://example.com).')
}

const checks = {
  async 'write with every block and a photo, preview, publish, and read it on the website'(browser) {
    const { page, context, done } = await open(browser)
    await button(page, 'Publish').click()
    await button(page, 'Confirm publish').click()
    await page.getByText('Give the blog a title.').waitFor()
    await page.waitForFunction(() => document.activeElement?.id === 'blog-title')
    assert.equal(await page.getByLabel('Author').inputValue(), 'Demo Editor')
    await fill(page, 'Our <b>first</b> blog')
    await page.getByLabel('Tags').fill('aws, Club, aws')
    await page.getByTestId('blog-cover-file').setInputFiles(fileURLToPath(PHOTO))
    await page.getByLabel('Describe the picture').fill('A speaker with a microphone')
    for (const [add, fields] of [
      ['Heading', { Heading: 'Part two' }], ['List', { List: 'one\ntwo\n\nthree' }], ['Quote', { Quote: 'Ship it', 'Who said it (optional)': 'A mentor' }],
      ['Code', { Language: 'js', Code: 'if (a) {\n  b()\n}' }], ['Note', { Note: 'Mind the bill.' }], ['Question and answer', { Question: 'Why?', Answer: 'Because.' }],
    ]) {
      await page.getByRole('group', { name: 'Add to the blog' }).getByRole('button', { name: add, exact: true }).click()
      const block = page.getByTestId('blog-block').last()
      for (const [label, text] of Object.entries(fields)) await block.getByLabel(label, { exact: true }).fill(text)
    }
    await page.getByRole('button', { name: /^Move Question and answer 7 up/ }).click()
    if (await button(page, 'Preview').isVisible()) await button(page, 'Preview').click()
    const preview = page.getByTestId('blog-preview')
    assert.equal(await preview.locator('h3').innerText(), 'Our <b>first</b> blog')
    assert.equal(await preview.locator('p em').innerText(), 'paragraph')
    assert.equal(await preview.locator('img').evaluate(async (i) => { await i.decode(); return i.naturalWidth > 100 }), true)
    await button(page, 'Save draft').click()
    await says(page, 'Draft saved.')
    const site = await context.newPage()
    await site.goto(SITE + '/journal/stories/our-b-first-b-blog')
    await site.getByText('This story isn’t here.').waitFor()
    await twice(page, 'Publish', 'Confirm publish')
    await says(page, 'Published on the website.')
    await state(page, 'On the website')
    await site.goto(SITE + '/journal')
    await site.locator('.jr-stories').getByText('Our <b>first</b> blog').first().click()
    await site.locator('.st-head h1').waitFor()
    assert.equal((await site.locator('.st-head h1').innerText()).replace(/\s+/g, ' '), 'Our <b>first</b> blog')
    assert.deepEqual(await site.locator('.st-body > *').evaluateAll((all) => all.map((e) => e.className || e.tagName)), ['P', 'P', 'H2', 'UL', 'BLOCKQUOTE', 'st-code', 'st-qa', 'st-note', 'st-tags'])
    assert.equal(await site.locator('.st-body pre').innerText(), 'if (a) {\n  b()\n}')
    const cover = site.locator('img.st-lead')
    assert.equal(await cover.getAttribute('alt'), 'A speaker with a microphone')
    assert.equal(await cover.evaluate(async (i) => { await i.decode(); return i.naturalWidth > 100 }), true)
    await done()
  },

  async 'edit a published blog as a draft, publish it, take it off, delete it'(browser) {
    const { page, context, done } = await open(browser)
    await fill(page, 'Version one')
    await twice(page, 'Publish', 'Confirm publish')
    await says(page, 'Published on the website.')
    await page.getByLabel('Title').fill('Version two')
    await state(page, 'On the website, with changes not published')
    await button(page, 'Save draft').click()
    await says(page, 'Draft saved.')
    const site = await context.newPage()
    const title = async () => { await site.goto(SITE + '/journal/stories/version-one'); return site.locator('.st-head h1, .jr-state h1').innerText() }
    assert.equal(await title(), 'Version one')
    await twice(page, 'Publish changes', 'Confirm publish')
    await says(page, 'Published on the website.')
    assert.equal(await title(), 'Version two')
    await twice(page, 'Take off website', 'Confirm take off')
    await says(page, 'Taken off the website.')
    assert.match(await title(), /isn’t here/)
    await twice(page, 'Delete blog', 'Confirm delete')
    await says(page, 'Blog deleted.')
    assert.equal(await page.getByTestId('blog-row').filter({ hasText: 'Version two' }).count(), 0)
    await done()
  },

  async 'edit a blog that is already on the website, then go back to the original'(browser) {
    const { page, context, done } = await open(browser, { option: 'Edit a blog', role: 'admin' })
    assert.equal(await page.getByTestId('blog-row').count(), 12)
    await page.getByLabel('Search by title or author').fill('hands up')
    await page.getByRole('button', { name: /^Edit: Hands up/ }).click()
    await state(page, 'On the website')
    assert.equal(await page.getByTestId('blog-block').count(), 6)
    await page.getByLabel('Title').fill('Hands down')
    await twice(page, 'Publish changes', 'Confirm publish')
    await says(page, 'Published on the website.')
    const site = await context.newPage()
    await site.goto(SITE + '/journal/stories/hands-up-laptops-open')
    await site.locator('.st-head h1', { hasText: 'Hands down' }).waitFor()
    assert.equal(await site.locator('.st-print').count(), 1)
    assert.equal(await site.locator('.st-figure img').count(), 4)
    await twice(page, 'Go back to original', 'Lose all changes?')
    await says(page, 'Back to the original.')
    assert.equal(await page.getByLabel('Title').inputValue(), 'Hands up, laptops open')
    await site.reload()
    await site.locator('.st-head h1', { hasText: 'Hands up' }).waitFor()
    await done()
  },

  async 'no connection: nothing written is lost, and the website still opens'(browser) {
    const { page, context, net, done } = await open(browser)
    await fill(page, 'Offline')
    net.down = true
    await button(page, 'Save draft').click()
    await page.getByRole('alert').getByText(/Could not reach the server/).waitFor()
    await page.getByTestId('blog-cover-file').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') })
    await page.getByRole('alert').getByText(/could not be read/).waitFor()
    const site = await context.newPage()
    await site.goto(SITE + '/journal')
    await site.locator('.jr-index li').first().waitFor()
    net.down = false
    await page.getByTestId('rail-home').click()
    await page.getByTestId('home').waitFor()
    await page.getByTestId('open-cards').click()
    await choose(page, 'New blog')
    assert.equal(await page.getByLabel('Title').inputValue(), 'Offline')
    await page.getByTestId('to-cards').click()
    await choose(page, 'New blog')
    assert.equal(await page.getByLabel('Title').inputValue(), 'Offline')
    await button(page, 'Save draft').click()
    await says(page, 'Draft saved.')
    await done()
  },

  async 'two people editing: the second is told, not overwritten'(browser) {
    const { page, db, done } = await open(browser)
    await fill(page, 'Shared')
    await button(page, 'Save draft').click()
    await says(page, 'Draft saved.')
    await db.query(`update blogs set draft = jsonb_set(draft, '{title}', '"Theirs"')`)
    await page.getByLabel('Title').fill('Mine')
    await button(page, 'Save draft').click()
    await page.getByRole('alert').getByText(/Someone else changed/).waitFor()
    assert.equal((await db.query(`select draft ->> 'title' as t from blogs`)).rows[0].t, 'Theirs')
    assert.equal(await page.getByLabel('Title').inputValue(), 'Mine')
    await done()
  },

  async 'phones and small screens fit'(browser) {
    for (const width of [320, 390, 768]) {
      const { page, done } = await open(browser, { viewport: { width, height: 800 }, reducedMotion: 'reduce' })
      await fill(page, 'A'.repeat(100))
      for (const name of ['Code', 'Picture', 'Question and answer']) await page.getByRole('group', { name: 'Add to the blog' }).getByRole('button', { name, exact: true }).click()
      assert.equal(await overflows(page), false, 'editor ' + width)
      await button(page, 'Preview').click()
      assert.equal(await overflows(page), false, 'preview ' + width)
      await button(page, 'All blogs').click()
      await page.getByTestId('blog-row').first().waitFor()
      assert.equal(await overflows(page), false, 'list ' + width)
      await done()
    }
  },
}

const browser = await chromium.launch({ channel: 'msedge' })
const waiting = Object.entries(checks).filter(([name]) => name.includes(process.argv[2] ?? ''))
let failed = 0
await Promise.all(Array.from({ length: 2 }, async () => {
  while (waiting.length) {
    const [name, run] = waiting.shift()
    const from = Date.now()
    try { await run(browser); console.log(`PASS ${name} (${((Date.now() - from) / 1000).toFixed(1)} s)`) } catch (e) { failed++; console.log(`FAIL ${name}\n${e.stack}`) }
  }
}))
await browser.close()
process.exit(failed ? 1 : 0)
