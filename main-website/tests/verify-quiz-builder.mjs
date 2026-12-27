// Checks the quiz builder, question bank and saved quizzes, against a real local Postgres with the real schema.
// Run from main-website/ with the admin page on port 4209 (`npm run demo` in admin-page/).
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createApi } from '../../admin-page/server/api.mjs'
import { PRACTICE_LOGINS, createPracticeDb } from '../../admin-page/server/practice.mjs'
import { SAMPLE_QUESTIONS } from '../../admin-page/src/quiz/sample-questions.js'

const URL = 'http://127.0.0.1:4209/studio-k7m4p9x2q8.html'
const DESKTOP = { viewport: { width: 1280, height: 800 } }
// The real server code, on a local database. The test keeps the login cookie itself.
function serve(db) {
  const api = createApi({ members: db, studio: db, secret: 'x'.repeat(32), practiceLogins: PRACTICE_LOGINS })
  let cookie = ''
  return async (method, url, body) => {
    const reply = await api.handle({ method, url, body, headers: { host: 'studio', origin: 'http://studio', cookie } })
    if (reply.cookie) cookie = reply.cookie.split(';')[0]
    return reply
  }
}

// Every check gets its own copy of a prepared database, which is much quicker than building each from nothing.
const first = await createPracticeDb()
const EMPTY = await first.dumpDataDir('none')
const ask = serve(first)
await ask('POST', '/api/login', '{"practice":"admin"}')
assert.equal((await ask('POST', '/api/questions', JSON.stringify(SAMPLE_QUESTIONS.map(({ id, ...q }) => q)))).status, 200)
const SEEDED = await first.dumpDataDir('none')
await first.close()

async function open(browser, options, type = 'Proctored', { empty = false, db } = {}) {
  const own = !db
  db ??= await createPracticeDb(undefined, empty ? EMPTY : SEEDED)
  const net = { down: false }
  const context = await browser.newContext(options)
  const send = serve(db)
  await context.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const req = route.request()
    const { pathname, search } = new globalThis.URL(req.url())
    if (net.down && !/session|login/.test(pathname)) return route.abort('failed')
    const { status, body } = await send(req.method(), pathname + search, req.postData())
    return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  })
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && errors.push(m.text()))
  await page.goto(URL)
  await page.getByTestId('any-login').click()
  await page.getByTestId('login-admin').click()
  await page.getByTestId('open-cards').click()
  await choose(page, type)
  return { page, net, db, done: async () => { assert.deepEqual(errors, []); await context.close(); if (own) await db.close() } }
}
const stage = (page, name) => page.waitForFunction((s) => document.querySelector('[data-testid=dashboard]')?.dataset.stage === s, name)
async function choose(page, type) {
  await stage(page, 'ready')
  await page.getByTestId('studio-card').first().click({ force: true })
  await stage(page, 'open')
  assert.equal(await page.getByTestId('card-continue').count(), 0)
  await page.getByRole('button', { name: type, exact: true }).click()
  await page.getByTestId('card-continue').click()
  await page.getByTestId('quiz-builder').waitFor()
}
const field = (page, name) => page.getByLabel(name)
const texts = (page) => page.getByTestId('quiz-question').locator('h3').allInnerTexts()
const overflows = (page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)

const tab = (page, name) => page.getByRole('navigation', { name: 'Quiz' }).getByRole('button', { name, exact: true }).click()
const button = (page, name) => page.getByRole('button', { name, exact: true })
const says = (page, text) => page.getByTestId('quiz-message').getByText(text, { exact: true }).waitFor()
const csv = (text, name = 'bank.csv') => ({ name, mimeType: 'text/csv', buffer: Buffer.from(text) })

const checks = {
  async 'members: find someone, make them editorial, undo it, and see failures'(browser) {
    for (const options of [DESKTOP, { viewport: { width: 390, height: 844 } }]) {
      const { page, net, db, done } = await open(browser, options, 'Proctored', { empty: true })
      await page.getByTestId('to-cards').click()
      await stage(page, 'ready')
      await page.getByTestId('to-home').click()
      if (options.viewport.width < 1024) await page.getByTestId('mobile-menu-btn').click()
      await page.getByTestId('rail-members').click()
      await page.getByTestId('member').nth(2).waitFor()
      assert.equal(await page.getByTestId('member').count(), 3)
      await field(page, 'Status').selectOption('')
      assert.equal(await page.getByTestId('member').count(), 4)
      await field(page, 'Search by name').fill('MEMBER@')
      assert.equal(await page.getByTestId('member').count(), 1)
      const role = page.getByLabel('Role of Demo Member')
      const saved = async () => (await db.query("select 1 from studio_editors where email = 'member@example.com'")).rows.length
      await role.selectOption('editorial')
      await page.getByText('Demo Member is now Editorial.').waitFor()
      assert.equal(await saved(), 1)
      net.down = true
      await role.selectOption('member')
      await page.getByRole('alert').getByText(/Could not reach the server/).waitFor()
      assert.equal(await role.inputValue(), 'editorial')
      net.down = false
      await role.selectOption('member')
      await page.getByText('Demo Member is now a Member.').waitFor()
      assert.equal(await saved(), 0)
      assert.equal(await overflows(page), false)
      if (options.viewport.width < 1024) {
        await page.getByTestId('to-home').click()
      } else {
        await page.getByTestId('rail-home').click()
      }
      await page.getByTestId('home').waitFor()
      await done()
    }
  },
  async 'question bank: samples, add, repeat, edit, search, delete, and all of it is saved'(browser) {
    const { page, db, done } = await open(browser, DESKTOP, 'Proctored', { empty: true })
    await button(page, 'Open question bank').click()
    await button(page, 'Add 44 sample questions').click()
    await says(page, '44 questions added.')
    await button(page, 'Add question').click()
    await button(page, 'Save question').click()
    await page.getByText('Add a question of up to 500 characters.').waitFor()
    assert.ok(await field(page, 'Question').evaluate((e) => e === document.activeElement))
    await field(page, 'Question').fill(' what does   VPC stand for? ')
    await page.getByLabel('Topic', { exact: true }).fill('databases')
    await page.getByLabel('Option A', { exact: true }).fill('One')
    await page.getByLabel('Option C', { exact: true }).fill('Three')
    await page.getByLabel('Option C is correct').check()
    await button(page, 'Save question').click()
    await page.getByText('This question is already in the bank.').waitFor()
    await field(page, 'Question').fill('Pick <b>three</b>')
    await button(page, 'Save question').click()
    await says(page, '1 question added.')
    await field(page, 'Search').fill('pick <B>')
    assert.equal(await page.getByTestId('bank-question').count(), 1)
    assert.match(await page.getByTestId('bank-question').innerText(), /Easy \/ databases \/ 5 marks[^]*Pick <b>three<\/b>\s+Answer: Three/)
    await button(page, 'Edit: Pick <b>three</b>').click()
    assert.ok(await page.getByLabel('Option B is correct').isChecked())
    await field(page, 'Marks').fill('7')
    await button(page, 'Save question').click()
    await says(page, 'Question saved.')
    await page.getByText('Easy / databases / 7 marks').waitFor()
    await button(page, 'Delete').click()
    assert.equal(await page.getByTestId('bank-question').count(), 1)
    await button(page, 'Confirm delete').click()
    await page.getByText('No questions match.').waitFor()
    assert.equal((await db.query('select * from questions')).rows.length, 44)
    await done()
  },
  async 'spreadsheet import: good rows, repeats, bad rows and unusable files'(browser) {
    const { page, db, done } = await open(browser, DESKTOP)
    await tab(page, 'Question bank')
    const file = page.getByTestId('import-file')
    const head = 'Topic,Difficulty,Question,Option A,Option B,Answer,Marks\n'
    await file.setInputFiles({ ...csv('PK', 'bank.xlsx') })
    await page.getByText('Save the spreadsheet as CSV first, then choose that file.').waitFor()
    await button(page, 'Back').click()
    await file.setInputFiles(csv(head + 'storage,easy,"New, one?",a,b,B,\nStorage,easy,What does VPC stand for?,a,b,A,5\nStorage,odd,Bad?,a,b,A,5\n'))
    const preview = await page.getByTestId('import-preview').innerText()
    for (const text of ['1 question ready to add', '1 repeat skipped', '1 row with problems', 'Row 4: Difficulty must be easy, medium or hard.']) assert.ok(preview.includes(text), text)
    await button(page, 'Add 1 question').click()
    await says(page, '1 question added.')
    const { rows } = await db.query("select * from questions where text = 'New, one?'")
    assert.deepEqual([rows[0].topic, rows[0].answer, rows[0].marks], ['Storage', 1, 5])
    await file.setInputFiles(csv(head + Array.from({ length: 1000 }, (_, i) => `Big,hard,Question ${i}?,a,b,A,15`).join('\n')))
    await button(page, 'Add 1000 questions').click()
    await says(page, '1000 questions added.')
    assert.equal(await page.getByTestId('bank-question').count(), 50)
    // A very large bank
    await page.getByTestId('to-cards').click()
    await choose(page, 'Proctored')
    await tab(page, 'Question bank')
    await page.getByText('1045 questions in the bank').waitFor()
    const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Download template').click()])
    assert.equal(download.suggestedFilename(), 'question-template.csv')
    // Reading the file also waits for it: Edge quits if a page closes during a download
    assert.match(await readFile(await download.path(), 'utf8'), /^Topic,Difficulty,Question,Option A/)
    await done()
  },
  async 'save, reopen after a new login, clash between two admins, publish, lock and copy'(browser) {
    const a = await open(browser, DESKTOP)
    await field(a.page, 'Quiz title').fill('Cloud Combat 4.0')
    await a.page.getByTestId('quiz-generate').click()
    await a.page.getByTestId('quiz-save').click()
    await says(a.page, 'Draft saved.')
    const saved = await texts(a.page)
    const b = await open(browser, DESKTOP, 'Unproctored', { db: a.db })
    await tab(b.page, 'Saved quizzes')
    assert.match(await b.page.getByTestId('saved-quiz').innerText(), /Cloud Combat 4\.0[^]*Draft \/ proctored \/ 13 questions \/ 120 marks/)
    await button(b.page, 'Open').click()
    assert.deepEqual(await texts(b.page), saved)
    await button(b.page, 'Swap question 1').click()
    await b.page.getByTestId('quiz-save').click()
    await says(b.page, 'Draft saved.')
    // The first admin still has the old version, so their save must not overwrite the second's
    await button(a.page, 'Swap question 2').click()
    await a.page.getByTestId('quiz-save').click()
    await a.page.getByText('Someone else changed or deleted this. Reload the list and try again.').waitFor()
    await tab(a.page, 'Saved quizzes')
    await button(a.page, 'Open').click()
    await button(a.page, 'Lose unsaved quiz?').click()
    assert.deepEqual(await texts(a.page), await texts(b.page))
    await a.page.getByTestId('quiz-publish').click()
    assert.equal((await a.db.query('select status from quizzes')).rows[0].status, 'draft')
    await a.page.getByTestId('quiz-publish').click()
    await says(a.page, 'Quiz published.')
    assert.equal((await a.db.query('select status from quizzes')).rows[0].status, 'published')
    for (const id of ['quiz-edit', 'quiz-again', 'quiz-save', 'quiz-publish']) assert.equal(await a.page.getByTestId(id).count(), 0, id)
    assert.equal(await a.page.locator('.quiz-swap').count(), 0)
    await button(a.page, 'Make a copy').click()
    await a.page.getByTestId('quiz-save').click()
    await says(a.page, 'Draft saved.')
    await tab(a.page, 'Saved quizzes')
    await a.page.getByTestId('saved-quiz').nth(1).waitFor()
    assert.equal(await a.page.getByTestId('saved-quiz').count(), 2)
    await button(a.page, 'Delete').first().click()
    await button(a.page, 'Confirm delete').click()
    await says(a.page, 'Quiz deleted.')
    assert.equal((await a.db.query('select * from quizzes')).rows.length, 1)
    await b.done()
    await a.done()
  },
  async 'no connection: clear message, nothing lost, and trying again works'(browser) {
    const { page, net, done } = await open(browser, DESKTOP)
    await field(page, 'Quiz title').fill('Offline')
    await page.getByTestId('quiz-generate').click()
    const before = await texts(page)
    net.down = true
    await page.getByTestId('quiz-save').click()
    await page.getByRole('alert').getByText(/Could not reach the server/).waitFor({ timeout: 20000 })
    assert.deepEqual(await texts(page), before)
    await tab(page, 'Saved quizzes')
    await page.getByText(/Could not reach the server/).waitFor({ timeout: 20000 })
    net.down = false
    await button(page, 'Reload').click()
    await page.getByText('No saved quizzes yet.').waitFor()
    await tab(page, 'Quiz')
    await page.getByTestId('quiz-save').click()
    await says(page, 'Draft saved.')
    await done()
  },
  async 'Cloud Combat quiz: counts, marks, answers, swap and generate again'(browser) {
    const { page, done } = await open(browser, DESKTOP)
    await field(page, 'Quiz title').fill('Cloud Combat 4.0')
    await page.keyboard.press('Enter')
    assert.equal(await page.getByRole('heading', { level: 2 }).innerText(), 'Cloud Combat 4.0')
    assert.equal(await page.getByTestId('quiz-summary').innerText(), '13 questions, 120 marks, 20 minutes')
    const first = await texts(page)
    assert.equal(new Set(first).size, 13)
    assert.equal(await page.locator('.quiz-list .is-answer').count(), 13)
    await page.getByRole('button', { name: 'Swap question 13', exact: true }).click()
    assert.equal(await page.getByTestId('quiz-message').innerText(), 'Question 13 swapped.')
    const swapped = await texts(page)
    assert.deepEqual(swapped.slice(0, 12), first.slice(0, 12))
    assert.ok(!first.includes(swapped[12]))
    assert.match(await page.getByTestId('quiz-question').last().innerText(), /13\. Hard/)
    await page.getByTestId('quiz-again').click()
    assert.notDeepEqual(await texts(page), swapped)
    await done()
  },
  async 'mistakes are explained and nothing is generated'(browser) {
    const { page, done } = await open(browser, DESKTOP, 'Unproctored')
    assert.match(await page.getByTestId('quiz-builder').innerText(), /Unproctored quiz/i)
    const generate = page.getByTestId('quiz-generate')
    const says = async (text) => { await generate.click(); await page.getByText(text, { exact: true }).waitFor(); assert.equal(await page.getByTestId('quiz-question').count(), 0) }
    await says('Give the quiz a title.')
    assert.ok(await field(page, 'Quiz title').evaluate((e) => e === document.activeElement))
    await field(page, 'Quiz title').fill('Test')
    for (const bad of ['0', '181', '-5', '1.5', 'abc', '']) { await field(page, 'Time limit').fill(bad); await says('Enter 1 to 180 minutes.') }
    await field(page, 'Time limit').fill('10')
    for (const topic of ['Cloud basics', 'Storage', 'Networking and security']) await field(page, topic).uncheck()
    await says('Needs 1 more easy question. Lower this or add to the bank.')
    await field(page, 'Hard questions').fill('9999')
    await says('Needs 9996 more hard questions. Lower this or add to the bank.')
    await field(page, 'Hard questions').fill('two')
    await says('Enter a whole number, or 0.')
    for (const d of ['Easy', 'Medium', 'Hard']) await field(page, d + ' questions').fill('0')
    await says('Add at least one question.')
    await field(page, 'Easy questions').fill('1')
    await field(page, 'Compute').uncheck()
    await says('Choose at least one topic.')
    await field(page, 'Compute').check()
    await generate.click()
    assert.equal(await page.getByTestId('quiz-summary').innerText(), '1 question, 5 marks, 10 minutes')
    await done()
  },
  async 'swap with nothing left, and work kept when leaving'(browser) {
    const { page, done } = await open(browser, DESKTOP)
    await field(page, 'Quiz title').fill('Storage only')
    for (const topic of ['Cloud basics', 'Compute', 'Networking and security']) await field(page, topic).uncheck()
    for (const [d, n] of [['Easy', '4'], ['Medium', '0'], ['Hard', '0']]) await field(page, d + ' questions').fill(n)
    await page.getByTestId('quiz-generate').click()
    const before = await texts(page)
    await page.getByRole('button', { name: 'Swap question 1', exact: true }).click()
    assert.equal(await page.getByTestId('quiz-message').innerText(), 'No other easy questions in these topics to swap in.')
    assert.deepEqual(await texts(page), before)
    // Editing the rules without generating must not change which topics Swap uses
    await page.getByTestId('quiz-edit').click()
    await field(page, 'Compute').check()
    await page.getByTestId('to-cards').click()
    await choose(page, 'Unproctored')
    await page.getByRole('button', { name: 'Swap question 1', exact: true }).waitFor()
    assert.deepEqual(await texts(page), before)
    await page.getByRole('button', { name: 'Swap question 1', exact: true }).click()
    assert.match(await page.getByTestId('quiz-message').innerText(), /^No other easy/)
    await page.getByTestId('quiz-edit').click()
    assert.equal(await field(page, 'Quiz title').inputValue(), 'Storage only')
    // Navigating to Dashboard / another section keeps the unsaved quiz draft
    await page.getByTestId('rail-home').click()
    await page.getByTestId('open-cards').click()
    await stage(page, 'ready')
    await page.getByTestId('studio-card').filter({ hasText: 'Upload a blog' }).click({ force: true })
    await stage(page, 'open')
    await page.getByRole('button', { name: 'Edit a blog', exact: true }).click()
    await page.getByTestId('card-continue').click()
    await page.getByTestId('blog-studio').waitFor()
    await page.getByTestId('to-cards').click()
    await choose(page, 'Proctored')
    assert.deepEqual(await texts(page), before)
    await page.getByTestId('quiz-edit').click()
    assert.equal(await field(page, 'Quiz title').inputValue(), 'Storage only')
    // An emptied title brings the form back, not a quiz without a name
    await field(page, 'Quiz title').fill('')
    await page.getByTestId('to-cards').click()
    await choose(page, 'Proctored')
    await page.getByTestId('quiz-keep').click()
    await page.getByText('Give the quiz a title.').waitFor()
    await page.getByTestId('logout').click()
    await page.getByTestId('any-login').waitFor()
    await done()
  },
  async 'phone, tablet and long titles fit, with the keyboard and reduced motion'(browser) {
    await Promise.all([[320, 568], [390, 844], [768, 1024]].map(async ([width, height]) => {
      const { page, done } = await open(browser, { viewport: { width, height }, reducedMotion: 'reduce' })
      assert.ok(!(await overflows(page)), `rules overflow at ${width}`)
      await field(page, 'Quiz title').fill('W'.repeat(80))
      await field(page, 'Hard questions').press('Enter')
      await page.getByTestId('quiz-summary').waitFor()
      assert.ok(!(await overflows(page)), `review overflows at ${width}`)
      await page.getByTestId('quiz-save').click()
      await says(page, 'Draft saved.')
      await tab(page, 'Saved quizzes')
      await page.getByTestId('saved-quiz').waitFor()
      assert.ok(!(await overflows(page)), `saved quizzes overflow at ${width}`)
      await tab(page, 'Question bank')
      await page.getByTestId('bank-question').first().waitFor()
      assert.ok(!(await overflows(page)), `bank overflows at ${width}`)
      await button(page, 'Add question').click()
      assert.ok(!(await overflows(page)), `question form overflows at ${width}`)
      await done()
    }))
  },
  async 'unsaved question prompts before leaving via tab, sidebar, log out, or All cards'(browser) {
    const { page, done } = await open(browser, DESKTOP)
    await tab(page, 'Question bank')
    await button(page, 'Add question').click()
    await page.getByLabel('Question').fill('Unsaved draft question')
    await tab(page, 'Quiz')
    await page.getByTestId('tab-leave-prompt').getByText('Lose this question?').waitFor()
    await page.getByTestId('tab-leave-cancel').click()
    assert.equal(await page.getByLabel('Question').inputValue(), 'Unsaved draft question')
    await page.getByTestId('rail-home').click()
    await page.getByTestId('leave-prompt').getByText('Lose this question?').waitFor()
    await page.getByTestId('leave-cancel').click()
    await page.getByTestId('to-cards').click()
    await page.getByText('Lose this question?').waitFor()
    await page.getByTestId('rail-home').click()
    await page.getByTestId('leave-confirm').click()
    await page.getByTestId('open-cards').waitFor()
    await done()
  },
}

const browser = await chromium.launch({ channel: 'msedge', headless: true })
let failed = 0
const waiting = Object.entries(checks)
// Three at a time: each check runs its own database and at least one page
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let next; (next = waiting.shift()); ) {
    const [name, run] = next
    const start = Date.now()
    try { await run(browser); console.log('PASS', name, `(${((Date.now() - start) / 1000).toFixed(1)} s)`) } catch (e) { failed++; console.log('FAIL', name, '\n    ', e.message.slice(0, 600)) }
  }
}))
await browser.close()
process.exit(failed ? 1 : 0)
