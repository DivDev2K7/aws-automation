// Checks the admin page's quiz builder. Run from main-website/ with the admin page on port 4209.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const URL = 'http://127.0.0.1:4209/studio-k7m4p9x2q8.html'
const user = { id: 'admin-1', email: 'admin@example.com' }
const reply = (route, body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })

async function open(browser, options, type = 'Proctored') {
  const context = await browser.newContext(options)
  await context.route(/\/(auth|rest)\/v1\//, (route) => {
    const url = route.request().url()
    if (url.includes('/token')) return reply(route, { access_token: 'a', token_type: 'bearer', expires_in: 3600, refresh_token: 'b', user })
    if (url.includes('/admins')) return reply(route, { user_id: user.id, name: 'Test Admin' })
    return reply(route, url.includes('/user') ? user : {})
  })
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto(URL)
  await page.getByTestId('login-email').fill('admin@example.com')
  await page.getByTestId('login-password').fill('FakePassword123!')
  await page.getByTestId('login-submit').click()
  await page.getByTestId('open-cards').click()
  await choose(page, type)
  return { page, errors, done: async () => { assert.deepEqual(errors, []); await context.close() } }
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

const checks = {
  async 'Cloud Combat quiz: counts, marks, answers, swap and generate again'(browser) {
    const { page, done } = await open(browser, { viewport: { width: 1280, height: 800 } })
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
    assert.ok(await page.getByTestId('quiz-publish').isDisabled())
    await done()
  },
  async 'mistakes are explained and nothing is generated'(browser) {
    const { page, done } = await open(browser, { viewport: { width: 1280, height: 800 } }, 'Unproctored')
    assert.match(await page.getByTestId('quiz-builder').innerText(), /Unproctored quiz/i)
    const generate = page.getByTestId('quiz-generate')
    const says = async (text) => { await generate.click(); await page.getByText(text, { exact: true }).waitFor(); assert.equal(await page.getByTestId('quiz-question').count(), 0) }
    await says('Give the quiz a title.')
    assert.ok(await field(page, 'Quiz title').evaluate((e) => e === document.activeElement))
    await field(page, 'Quiz title').fill('Test')
    for (const bad of ['0', '181', '-5', '1.5', 'abc', '']) { await field(page, 'Time limit').fill(bad); await says('Enter 1 to 180 minutes.') }
    await field(page, 'Time limit').fill('10')
    for (const topic of ['Cloud basics', 'Storage', 'Networking and security']) await field(page, topic).uncheck()
    await says('Needs 1 more easy question. Lower this or add a topic.')
    await field(page, 'Hard questions').fill('9999')
    await says('Needs 9996 more hard questions. Lower this or add a topic.')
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
    const { page, done } = await open(browser, { viewport: { width: 1280, height: 800 } })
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
    assert.deepEqual(await texts(page), before)
    await page.getByRole('button', { name: 'Swap question 1', exact: true }).click()
    assert.match(await page.getByTestId('quiz-message').innerText(), /^No other easy/)
    await page.getByTestId('quiz-edit').click()
    assert.equal(await field(page, 'Quiz title').inputValue(), 'Storage only')
    await page.getByTestId('logout').click()
    await page.getByTestId('login-submit').waitFor()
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
      await done()
    }))
  },
}

const browser = await chromium.launch({ channel: 'msedge', headless: true })
let failed = 0
await Promise.all(Object.entries(checks).map(async ([name, run]) => {
  try { await run(browser); console.log('PASS', name) } catch (e) { failed++; console.log('FAIL', name, '\n    ', e.message.slice(0, 600)) }
}))
await browser.close()
process.exit(failed ? 1 : 0)
