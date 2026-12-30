// Checks the blog editor and that published blogs reach the Journal, using the real server code on a local database.
// Needs the admin page on port 4209 (`npm run demo` in admin-page/) and the built website (`npm run preview -- --port 4208`).
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
import { docx, image, link, p, run, table } from '../../admin-page/tests/docx.mjs'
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
    p.setDefaultTimeout(Number(process.env.WAIT ?? 12000))
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && errors.push(m.text()))
  })
  const page = await context.newPage()
  await page.goto(ADMIN)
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
  await text(page).click()
  await page.keyboard.type('First *paragraph*.')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Second with `code` and ')
  await tool(page, 'Link').click()
  await page.getByLabel('Link address').fill('example.com')
  await button(page, 'Add link').click()
}
const text = (page) => page.getByRole('textbox', { name: 'Blog text' })
const tool = (page, name) => page.getByRole('toolbar', { name: 'Formatting' }).getByRole('button', { name, exact: true })
const blocks = (page) => page.locator('.write-page > *').evaluateAll((all) => all.map((e) => e.querySelector('[data-testid]')?.dataset.testid.replace('write-', '') ?? e.tagName))
// Goes to a new empty line at the end of the text.
async function newLine(page) {
  await page.locator('.write-page > p').last().click()
  await page.keyboard.press('Control+End')
}
const PICTURE = readFileSync(PHOTO)
const wordFile = async (body, name = 'My talk.docx') => ({ name, mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: await docx(body, { picture: PICTURE }) })
const upload = async (page, file) => page.getByTestId('blog-word-file').setInputFiles(file)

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
    await page.keyboard.press('Escape')
    await text(page).click()
    await page.keyboard.press('Control+End')
    await page.keyboard.press('Enter')
    await tool(page, 'Heading').click()
    await page.keyboard.type('Part two')
    await page.keyboard.press('Enter')
    await tool(page, 'Bullet list').click()
    await page.keyboard.type('one')
    await page.keyboard.press('Enter')
    await page.keyboard.type('two')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await tool(page, 'Quote').click()
    await page.keyboard.type('Ship it')
    await page.getByLabel('Who said it (optional)').pressSequentially('A mentor')
    await newLine(page)
    await tool(page, 'Code block').click()
    await page.keyboard.type('if (a) {')
    await page.keyboard.press('Enter')
    await page.keyboard.type('  b()')
    await page.keyboard.press('Enter')
    await page.keyboard.type('}')
    await page.getByLabel('Language, for example python').fill('js')
    await newLine(page)
    await tool(page, 'Question and answer').click()
    await page.keyboard.type('Because.')
    await page.getByLabel('Question', { exact: true }).fill('Why?')
    await newLine(page)
    await tool(page, 'Note').click()
    await tool(page, 'Bold').click()
    await page.keyboard.type('Mind')
    await tool(page, 'Bold').click()
    await page.keyboard.type(' the bill.')
    assert.deepEqual(await blocks(page), ['P', 'P', 'H2', 'UL', 'quote', 'code', 'qa', 'note', 'P'])
    await button(page, 'Preview').click()
    const preview = page.getByTestId('blog-preview')
    assert.equal(await preview.locator('h3').innerText(), 'Our <b>first</b> blog')
    assert.equal(await preview.locator('p em').innerText(), 'paragraph')
    assert.equal(await preview.locator('aside strong').innerText(), 'Mind')
    assert.equal(await preview.locator('p a').getAttribute('href'), 'https://example.com')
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
    assert.equal(await site.locator('.st-note strong').innerText(), 'Mind')
    assert.equal(await site.locator('.st-body').innerText().then((t) => t.includes('*')), false)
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
    const before = await blocks(page)
    assert.ok(before.length >= 6 && before.includes('picture'), before.join())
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
    assert.deepEqual(await blocks(page), before)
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
    await page.getByTestId('to-cards').click()
    await choose(page, 'New blog')
    assert.equal(await page.getByLabel('Title').inputValue(), 'Offline')
    assert.match(await text(page).innerText(), /First paragraph/)
    net.down = true
    await upload(page, await wordFile([p([image('A photo')])]))
    await button(page, 'Add to the end').click()
    await page.getByRole('alert').getByText(/Could not reach the server/).waitFor()
    assert.match(await text(page).innerText(), /First paragraph/)
    net.down = false
    await button(page, 'Save draft').click()
    await says(page, 'Draft saved.')
    await done()
  },

  async 'a Word file appears ready to edit, and reaches the website'(browser) {
    const { page, context, done } = await open(browser)
    await upload(page, await wordFile([
      p('My talk', { style: 'Title' }), p('All about buckets', { style: 'Subtitle' }),
      p([run('Hello '), run('everyone', { bold: true }), run(', read '), link('this')]), p('Why', { style: 'Heading2' }),
      p('one', { list: 1 }), p('two', { list: 1 }), p([image('A speaker on stage')]), p('Me, talking', { style: 'Caption' }), p([image()]),
      p([image('Chart', 'rOdd')]), table(['Team', 'Score'], ['Lambda', '42']),
    ]))
    const word = page.getByTestId('blog-word')
    await word.getByText('“My talk.docx” is loaded.').waitFor()
    assert.match(await word.innerText(), /table was turned into a list[\s\S]*One picture could not be read/)
    assert.equal(await page.getByLabel('Title').inputValue(), 'My talk')
    assert.equal(await page.getByLabel('Summary').inputValue(), 'All about buckets')
    assert.deepEqual((await blocks(page)).slice(0, 6), ['P', 'H2', 'OL', 'picture', 'picture', 'UL'])
    assert.equal(await page.getByTestId('write-picture').first().locator('img').evaluate(async (i) => { await i.decode(); return i.naturalWidth > 100 }), true)
    // The loaded words are ordinary text: click and change them.
    await page.locator('.write-page h2').click()
    await page.keyboard.press('End')
    await page.keyboard.type(' buckets?')
    await page.getByLabel('Topic').selectOption('cloud')
    await twice(page, 'Publish', 'Confirm publish')
    await page.getByText('Describe every picture, for people who cannot see it.').waitFor()
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label')?.startsWith('Describe the picture'))
    await page.keyboard.type('The room')
    await twice(page, 'Publish', 'Confirm publish')
    await says(page, 'Published on the website.')
    const site = await context.newPage()
    await site.goto(SITE + '/journal/stories/my-talk')
    await site.locator('.st-head h1', { hasText: 'My talk' }).waitFor()
    assert.deepEqual(await site.locator('.st-body > *').evaluateAll((all) => all.map((e) => e.className || e.tagName)), ['P', 'H2', 'OL', 'st-figure', 'st-figure', 'UL'])
    assert.equal(await site.locator('.st-body h2').first().innerText(), 'Why buckets?')
    assert.equal(await site.locator('.st-body p strong').innerText(), 'everyone')
    assert.equal(await site.locator('.st-body a').first().getAttribute('href'), 'https://example.com/a%28b%29')
    assert.match(await site.locator('.st-figure figcaption').first().innerText(), /Me, talking/)
    await done()
  },

  async 'a Word file over started writing: replace, add, undo; wrong files are refused'(browser) {
    const { page, done } = await open(browser)
    await fill(page, 'Mine')
    const file = await wordFile([p('Theirs', { style: 'Title' }), p('From Word')])
    await upload(page, file)
    await button(page, 'Cancel').click()
    assert.equal(await page.getByLabel('Title').inputValue(), 'Mine')
    await upload(page, file)
    await button(page, 'Add to the end').click()
    await page.getByText('is loaded').waitFor()
    assert.equal(await page.getByLabel('Title').inputValue(), 'Mine')
    assert.match(await text(page).innerText(), /First paragraph[\s\S]*From Word/)
    await button(page, 'Undo upload').click()
    assert.doesNotMatch(await text(page).innerText(), /From Word/)
    await upload(page, file)
    await button(page, 'Replace it').click()
    await page.getByText('is loaded').waitFor()
    assert.equal(await page.getByLabel('Title').inputValue(), 'Theirs')
    assert.equal((await text(page).innerText()).trim(), 'From Word')
    await button(page, 'Undo upload').click()
    assert.equal(await page.getByLabel('Title').inputValue(), 'Mine')
    assert.match(await text(page).innerText(), /First paragraph/)
    await upload(page, { name: 'old.doc', mimeType: 'application/msword', buffer: Buffer.from('d0cf11e0a1b11ae1', 'hex') })
    await button(page, 'Replace it').click()
    await page.getByRole('alert').getByText(/old or locked Word file/).waitFor()
    assert.equal(await page.getByLabel('Title').inputValue(), 'Mine')
    await done()
  },

  async 'writing: undo, pasting from elsewhere, dropping a Word file, and saving while the cursor stays'(browser) {
    const { page, db, done } = await open(browser)
    await page.getByLabel('Title').fill('Pasted')
    await text(page).click()
    await text(page).evaluate((el) => {
      const data = new DataTransfer()
      data.setData('text/html', '<h1>Big</h1><p>Some <b>bold</b> <a href="javascript:alert(1)">bad</a><img src="https://evil.example/x.png"></p><ul><li>a</li></ul><script>alert(1)</script>')
      data.setData('text/plain', 'Big')
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
    })
    assert.deepEqual((await blocks(page)).slice(0, 3), ['H2', 'P', 'UL'])
    assert.equal(await page.locator('.write-page img:not(.ProseMirror-separator), .write-page a').count(), 0)
    await tool(page, 'Undo').click()
    assert.doesNotMatch(await text(page).innerText(), /Big/)
    await tool(page, 'Redo').click()
    await button(page, 'Save draft').click()
    await says(page, 'Draft saved.')
    assert.deepEqual((await db.query('select draft from blogs')).rows[0].draft.body, [{ type: 'heading', text: 'Big' }, { type: 'text', text: 'Some **bold** bad' }, { type: 'list', items: ['a'] }])
    await state(page, 'Draft, not on the website')
    await tool(page, 'Undo').click()
    await state(page, 'Draft, not on the website, with unsaved changes')
    await page.getByTestId('blog-picture-file').setInputFiles(fileURLToPath(PHOTO))
    await page.getByTestId('write-picture').waitFor()
    await page.getByRole('button', { name: 'Remove picture' }).click()
    assert.equal(await page.getByTestId('write-picture').count(), 0)
    const { buffer, name } = await wordFile([p('Dropped')], 'drop.docx')
    await page.getByTestId('blog-write').evaluate((el, { bytes, name }) => {
      const data = new DataTransfer()
      data.items.add(new File([new Uint8Array(bytes)], name))
      for (const type of ['dragover', 'drop']) el.dispatchEvent(new DragEvent(type, { dataTransfer: data, bubbles: true, cancelable: true }))
    }, { bytes: [...buffer], name })
    await button(page, 'Replace it').click()
    await page.getByText('“drop.docx” is loaded.').waitFor()
    assert.equal((await text(page).innerText()).trim(), 'Dropped')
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
      await upload(page, await wordFile([p('Long' + 'g'.repeat(90), { style: 'Title' }), p('w'.repeat(300)), p([run('x'.repeat(200), { font: 'Consolas' })]), p([image('Photo')]), p('Q: ' + 'q'.repeat(90)), p('A: yes'), table(['a', 'b'], ['c'.repeat(90), 'd'])]))
      await button(page, 'Replace it').click()
      await page.getByTestId('write-picture').waitFor()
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
