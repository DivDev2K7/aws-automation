// Checks the events screen and that its events reach the Events book, using the real server code on a local database.
// Needs the admin page on port 4209 (`npm run demo` in admin-page/) and the built website (`npm run preview -- --port 4208`).
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { createApi } from '../../admin-page/server/api.mjs'
import { PRACTICE_LOGINS, createPracticeDb } from '../../admin-page/server/practice.mjs'

const ADMIN = 'http://127.0.0.1:4209/studio-k7m4p9x2q8.html'
const SITE = process.env.SITE_TEST_URL || 'http://127.0.0.1:4208'
const PHOTO = fileURLToPath(new URL('../public/journal-data/media/speaker.webp', import.meta.url))

async function open(browser, { viewport = { width: 1280, height: 800 }, option = 'Online' } = {}) {
  const db = await createPracticeDb()
  const api = createApi({ members: db, studio: db, secret: 'x'.repeat(32), practiceLogins: PRACTICE_LOGINS })
  const net = { down: false }
  let cookie = ''
  const errors = []
  const watch = async (context) => {
    await context.route((url) => /^\/(api|[a-z]+-live)\//.test(url.pathname), async (route) => {
      const req = route.request()
      const { pathname, search } = new URL(req.url())
      if (net.down) return route.abort('failed')
      const reply = await api.handle({ method: req.method(), url: pathname + search, body: req.postData(), headers: { host: 'studio', origin: 'http://studio', cookie } })
      if (reply.cookie) cookie = reply.cookie.split(';')[0]
      return route.fulfill({ status: reply.status, contentType: reply.type ?? 'application/json', body: reply.bytes ?? JSON.stringify(reply.body) })
    })
    context.on('page', (p) => {
      p.setDefaultTimeout(20000)
      p.on('pageerror', (e) => errors.push(e.message))
      p.on('console', (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && errors.push(m.text()))
    })
  }
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' })
  await watch(context)
  const page = await context.newPage()
  await page.goto(ADMIN)
  await page.getByTestId('login-admin').click()
  await page.getByTestId('open-cards').click()
  await choose(page, option)
  // The home page with its Events section, past the intro.
  const others = []
  async function site({ still = true, size = viewport } = {}) {
    const c = await browser.newContext({ viewport: size, reducedMotion: still ? 'reduce' : 'no-preference' })
    others.push(c)
    await watch(c)
    const p = await c.newPage()
    await p.goto(SITE)
    await p.waitForFunction(() => document.querySelector('.loader-shell')?.dataset.phase === 'cloud')
    await p.locator('.loader-interaction').click()
    await p.waitForFunction(() => document.querySelector('.loader-shell').dataset.phase === 'landing' || document.querySelector('.destination-ready'))
    return p
  }
  return { page, db, net, site, done: async () => { assert.deepEqual(errors, []); for (const c of [context, ...others]) await c.close(); await db.close() } }
}
async function choose(page, option) {
  const stage = (name) => page.waitForFunction((s) => document.querySelector('[data-testid=dashboard]')?.dataset.stage === s, name)
  await stage('ready')
  await page.getByTestId('studio-card').filter({ hasText: 'Showcase an event' }).click({ force: true })
  await stage('open')
  await page.getByRole('button', { name: option, exact: true }).click()
  await page.getByTestId('card-continue').click()
  await page.getByTestId('event-studio').waitFor()
}
const button = (page, name) => page.getByRole('button', { name, exact: true })
const twice = async (page, first, second) => { await button(page, first).click(); await button(page, second).click() }
const says = (page, text) => page.getByTestId('event-message').getByText(text, { exact: true }).waitFor()
const rows = (page) => page.getByTestId('event-row').locator('h3').allInnerTexts()
const overflows = (page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
async function fill(page, title, points = 'Talks\n\nDemos') {
  await page.locator('#event-title').fill(title)
  await page.locator('#event-day').fill('5th Jan')
  await page.locator('#event-points').fill(points)
}
// Every page of the book: does its writing fit (slanted letters may lean a few pixels into the margin), and how much was it shrunk?
const pages = (p) => p.evaluate(() => [...document.querySelectorAll('.book-title-page,.book-info')].map((page) => {
  const box = { top: 0, bottom: page.clientHeight }
  const notes = [...page.children].filter((el) => el.matches('.note,.info-title') && el.offsetHeight)
  return { fit: Number(page.style.getPropertyValue('--fit') || 1), inside: notes.every((el) => el.offsetTop >= box.top && el.offsetTop + el.offsetHeight <= box.bottom && el.scrollWidth <= el.clientWidth + 8) }
}))
const turnTo = async (p, n) => {
  await p.locator('#events').focus()
  for (let i = 0; i < n; i++) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(1300) }
}
async function toBook(p) {
  await p.evaluate(() => { document.querySelector('.hero-nav a[href="#events"]').click() })
  await p.waitForFunction(() => { const e = document.querySelector('#events'); return e && !e.inert && getComputedStyle(e).visibility === 'visible' }, null, { timeout: 30000 })
}

const checks = {
  async 'add an online event with a poster, and read it on the website'(browser) {
    const { page, site, done } = await open(browser)
    // Publish is in view from the top of the long form.
    const bar = await button(page, 'Publish').boundingBox()
    assert.ok(bar.y + bar.height <= 800 && (await page.evaluate(() => document.documentElement.scrollHeight)) > 1000, JSON.stringify(bar))
    await twice(page, 'Publish', 'Confirm publish')
    await page.getByText('Give the event a name.').waitFor()
    await page.waitForFunction(() => document.activeElement?.id === 'event-title')
    assert.equal(await page.locator('#event-venue').inputValue(), 'Google Meet')
    await fill(page, 'Cloud <b>Day</b>')
    await page.getByLabel('Name 2').fill('Asha')
    await page.locator('#event-label').fill('Quiz')
    await page.locator('#event-rounds').fill('Round one')
    await page.getByTestId('poster-file').setInputFiles(PHOTO)
    await page.locator('#event-alt').fill('A speaker')
    await button(page, 'Preview').click()
    assert.match(await page.getByTestId('event-preview').innerText(), /Cloud <b>Day<\/b>[\s\S]*Asha[\s\S]*Google Meet[\s\S]*Talks[\s\S]*Round one/)
    await twice(page, 'Publish', 'Confirm publish')
    await says(page, 'Published on the website.')
    const p = await site()
    const last = p.locator('.book-flat li').filter({ has: p.locator('.note-title') }).last()
    await last.waitFor({ state: 'attached' })
    assert.equal(await p.locator('.book-flat > li').count(), 7)
    const text = await last.evaluate((e) => e.innerText)
    for (const word of ['07', '5th Jan', 'Cloud <b>Day</b>', 'Asha', 'Google Meet', 'What we covered', 'Demos', 'Quiz', 'Round one']) assert.ok(text.includes(word), word)
    assert.ok(!text.includes('POC'))
    assert.ok(await last.getByAltText('A speaker').evaluate(async (i) => { i.scrollIntoView(); await i.decode(); return i.naturalWidth > 100 }))
    await done()
  },

  async 'change, reorder, remove and put back the events already on the site'(browser) {
    const { page, site, done } = await open(browser, { option: 'Edit an event' })
    await page.getByTestId('event-row').nth(5).waitFor()
    await button(page, 'Edit: Data Nexus').click()
    await page.locator('#event-title').fill('Data Nexus 2')
    await button(page, 'Fill in the original').click()
    await button(page, 'Lose all changes?').click()
    assert.equal(await page.locator('#event-title').inputValue(), 'Data Nexus')
    await page.locator('#event-title').fill('Data Nexus 2')
    await twice(page, 'Publish changes', 'Confirm publish')
    await says(page, 'Published on the website.')
    await button(page, 'All events').click()
    await button(page, 'Move Data Nexus 2 up').click()
    await says(page, 'Order changed on the website.')
    await page.getByTestId('event-row').filter({ hasText: 'Cloud Genesis' }).getByRole('button', { name: 'Remove' }).click()
    await button(page, 'Confirm remove').click()
    await says(page, 'Taken off the website.')
    assert.deepEqual((await rows(page)).slice(0, 3), ['The Architecture SandBox', 'Data Nexus 2', 'The AI Cloud Stack'])
    const p = await site()
    await p.locator('.book-flat > li').first().waitFor({ state: 'attached' })
    assert.deepEqual((await p.locator('.book-flat .note-heading b').allTextContents()).slice(0, 3), ['The Architecture SandBox', 'Data Nexus 2', 'The AI Cloud Stack'])
    await button(page, 'Put back Cloud Genesis').click()
    await says(page, 'Back on the website.')
    assert.equal((await rows(page)).at(-1), 'Cloud Genesis')
    await done()
  },

  async 'the book turns to a seventh event, and a very full page still fits'(browser) {
    const { page, site, done } = await open(browser, { option: 'Offline' })
    assert.equal(await page.locator('#event-venue').inputValue(), '')
    await page.locator('#event-notes').fill('What to expect')
    await fill(page, 'W'.repeat(28) + ' ' + 'long title here '.repeat(2), Array(6).fill('Every one of these lines is as long as the form lets it be, so the page has the most writing it can ever have to show on it at one time, and then some more too.').join('\n'))
    await page.locator('#event-venue').fill('Kamaraj Auditorium')
    await page.locator('#event-label').fill('Rounds')
    await page.locator('#event-rounds').fill(Array(5).fill('This line is also as long as it may be, to see that the lower list of the page is not cut off at the bottom edge.').join('\n'))
    await page.getByTestId('poster-file').setInputFiles(PHOTO)
    await page.locator('#event-alt').fill('A speaker')
    await twice(page, 'Publish', 'Confirm publish')
    await says(page, 'Published on the website.')
    const p = await site({ still: false })
    await toBook(p)
    assert.match(await p.locator('.cover-sub').innerText(), /^Seven sessions\./)
    await turnTo(p, 7)
    const last = p.locator('.book-title-page').last()
    await p.waitForFunction(() => !([...document.querySelectorAll('.book-title-page')].at(-1).inert))
    assert.match(await last.innerText(), /07/)
    const found = await pages(p)
    assert.ok(found.every((f) => f.inside), JSON.stringify(found))
    assert.ok(found.some((f) => f.fit < 1), 'the full page was not shrunk')
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/book-7.png' })
    const phone = await site({ still: false, size: { width: 390, height: 844 } })
    await toBook(phone)
    await turnTo(phone, 7)
    const small = (await pages(phone)).at(-1)
    assert.ok(small.inside, JSON.stringify(small))
    assert.equal(await phone.locator('.book-info').last().getByText('What to expect').isVisible(), true)
    if (process.env.SHOTS) await phone.screenshot({ path: process.env.SHOTS + '/book-7-phone.png' })
    // The section after the book still follows it.
    await p.locator('.loader-shell').evaluate((el) => { const s = document.querySelector('.hero-scroll-stage'); el.scrollTop = s.offsetTop + s.offsetHeight - el.clientHeight * 1.1 })
    await p.waitForFunction(() => document.querySelector('#events').inert)
    await done()
  },

  async 'untouched or unreachable: the six built-in events, at their own size'(browser) {
    const { net, site, done } = await open(browser)
    net.down = true
    for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
      const p = await site({ still: false, size })
      await toBook(p)
      assert.match(await p.locator('.cover-sub').innerText(), /^Six sessions\./)
      const found = await pages(p)
      assert.equal(found.length, 12)
      if (size.width > 700) assert.ok(found.every((f) => f.inside && f.fit === 1), JSON.stringify(found))
      else console.log('     phone pages:', JSON.stringify(found.map((f) => f.fit)))
      await turnTo(p, 6)
      await p.waitForFunction(() => !([...document.querySelectorAll('.book-info')].at(-1).inert))
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/book-6-${size.width}.png` })
    }
    await done()
  },

  async 'nothing is lost: no connection, two admins, leaving and coming back'(browser) {
    const { page, net, db, done } = await open(browser)
    await fill(page, 'Mine')
    net.down = true
    await twice(page, 'Publish', 'Confirm publish')
    await page.getByRole('alert').getByText(/Could not reach the server/).waitFor()
    net.down = false
    await page.getByTestId('to-cards').click()
    await choose(page, 'Offline')
    assert.equal(await page.locator('#event-title').inputValue(), 'Mine')
    await page.getByText('Not on the website yet').waitFor()
    await db.query(`insert into events_book (events, updated_by) values ('[{"id":"x","title":"Theirs"}]', 'them')`)
    await twice(page, 'Publish', 'Confirm publish')
    await page.getByRole('alert').getByText(/Someone else changed the events/).waitFor()
    assert.equal((await db.query(`select events -> 0 ->> 'title' as t from events_book`)).rows[0].t, 'Theirs')
    assert.equal(await page.locator('#event-title').inputValue(), 'Mine')
    await done()
  },

  async 'menu and dashboard: straight to a job, live numbers, and unfinished work is kept'(browser) {
    const { page, done } = await open(browser)
    const menu = (id) => page.getByTestId('menu-' + id)
    await fill(page, 'Half written')
    assert.equal(await menu('showcase-event').getAttribute('aria-current'), 'page')
    await menu('upload-blog').click()
    await page.getByTestId('blog-row').first().waitFor()
    await menu('showcase-event').click()
    assert.equal(await page.locator('#event-title').inputValue(), 'Half written')
    await twice(page, 'Publish', 'Confirm publish')
    await says(page, 'Published on the website.')
    // Chosen photos would be lost, so the menu asks first.
    await menu('gallery-updation').click()
    await button(page, 'Add photos').click()
    await page.getByTestId('wall-file').setInputFiles(PHOTO)
    await page.getByTestId('wall-chosen').waitFor()
    await menu('home').click()
    await menu('home').getByText('Lose photos?').waitFor()
    await menu('home').click()
    await page.getByTestId('go-showcase-event').getByText('7 events in the book').waitFor()
    await page.getByTestId('go-create-quiz').click()
    await page.getByTestId('quiz-builder').waitFor()
    await menu('home').click()
    await page.getByTestId('go-showcase-event').click()
    assert.equal((await page.getByTestId('event-row').last().locator('h3').innerText()), 'Half written')
    await done()
  },

  async 'phones and small screens fit'(browser) {
    for (const width of [320, 390, 768]) {
      const { page, done } = await open(browser, { viewport: { width, height: 800 } })
      await fill(page, 'W'.repeat(60), 'W'.repeat(160))
      assert.equal(await overflows(page), false, 'form ' + width)
      await button(page, 'Preview').click()
      assert.equal(await overflows(page), false, 'preview ' + width)
      await button(page, 'All events').click()
      await page.getByTestId('event-row').first().waitFor()
      assert.equal(await overflows(page), false, 'list ' + width)
      await done()
    }
  },
}

const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-webgl', '--ignore-gpu-blocklist'] })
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
