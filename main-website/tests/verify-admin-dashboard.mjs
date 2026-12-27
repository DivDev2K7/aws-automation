// Verifies the redesigned Admin Dashboard, collapsible left panel, dark/light theme,
// rocket launch button, website traffic collection, and earlier studio polish fixes.
// Run from main-website/ with admin-page on 4209 (`npm run demo`) and main-website on 4208 (`npm run preview -- --port 4208`).
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createApi } from '../../admin-page/server/api.mjs'
import { PRACTICE_LOGINS, createPracticeDb, seedPracticeTraffic } from '../../admin-page/server/practice.mjs'

const ADMIN = 'http://127.0.0.1:4209/studio-k7m4p9x2q8.html'
const SITE = process.env.SITE_TEST_URL || 'http://127.0.0.1:4208'

async function setupContext(browser, { viewport = { width: 1440, height: 900 }, reducedMotion = 'no-preference', seedTraffic = true, failTrafficOnce = false } = {}) {
  const db = await createPracticeDb()
  if (seedTraffic) await seedPracticeTraffic(db)
  const api = createApi({ members: db, studio: db, secret: 'x'.repeat(32), practiceLogins: PRACTICE_LOGINS, practice: true })
  let cookie = ''
  let trafficFails = failTrafficOnce ? 1 : 0
  const trafficHits = []

  const context = await browser.newContext({ viewport, reducedMotion })
  await context.route((url) => /^\/(api|[a-z]+-live)\//.test(url.pathname), async (route) => {
    const req = route.request()
    const { pathname, search } = new URL(req.url())
    if (pathname === '/api/traffic' && trafficFails > 0) {
      trafficFails--
      return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Traffic temporary failure' }) })
    }
    if (pathname === '/traffic-live/hit') {
      trafficHits.push(JSON.parse(req.postData() || '{}'))
    }
    const reply = await api.handle({
      method: req.method(),
      url: pathname + search,
      body: req.postData(),
      headers: { host: 'studio', origin: 'http://studio', cookie },
    })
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
  return {
    page,
    context,
    db,
    trafficHits,
    errors,
    done: async () => {
      assert.deepEqual(errors, [])
      await context.close()
      await db.close()
    },
  }
}

async function loginAs(page, role = 'admin') {
  await page.goto(ADMIN, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('any-login').click()
  await page.getByTestId(`login-${role}`).click()
  await page.getByTestId('home').waitFor()
}

const overflows = (page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)

const browser = await chromium.launch({ channel: 'msedge', headless: true })
let failed = 0

async function check(name, fn) {
  const t0 = Date.now()
  try {
    await fn()
    console.log('PASS', name, `(${((Date.now() - t0) / 1000).toFixed(1)} s)`)
  } catch (err) {
    failed++
    console.log('FAIL', name, '\n    ', err.message)
  }
}

try {
  await check('admin dashboard analytics, period switch, panel hide/show, launch button & theme persistence', async () => {
    const { page, done } = await setupContext(browser, { viewport: { width: 1440, height: 900 } })
    await loginAs(page, 'admin')

    await page.getByTestId('home').waitFor()
    assert.equal(await page.locator('main').count(), 1)
    await page.getByTestId('practice-badge').waitFor()

    // Sidebar has only Dashboard + Members + Admin info + Log out (no Quizzes/Blog/Gallery/Events)
    const navTexts = await page.locator('.studio-rail .rail-item-label').allInnerTexts()
    assert.deepEqual(navTexts, ['Dashboard', 'Members'])
    await page.getByTestId('admin-info').waitFor()

    // 4 KPIs & period switch changes numbers
    const v30 = await page.getByTestId('kpi-visits').locator('.dash-kpi-value').innerText()
    await page.getByTestId('period-7').click()
    await page.waitForFunction(
      (prev) => document.querySelector('[data-testid="kpi-visits"] .dash-kpi-value')?.innerText !== prev,
      v30
    )
    await page.getByTestId('period-90').click()
    await page.getByTestId('period-30').click()

    // Hidden accessible tables for charts
    assert.equal(await page.locator('svg.dash-svg-chart').count(), 2)
    assert.equal(await page.locator('table.sr-only').count(), 2)

    // Hide panel / Show panel focus swap, inert, localStorage persistence, and launch button remains centred within 1px
    const checkLaunchCentered = async (label) => {
      const box = await page.getByTestId('open-cards').boundingBox()
      const vw = await page.evaluate(() => window.innerWidth)
      const diff = Math.abs(box.x + box.width / 2 - vw / 2)
      assert.ok(diff <= 1, `${label}: launch button not centred (${diff.toFixed(2)}px off from ${vw / 2})`)
      return box
    }
    const launchBefore = await checkLaunchCentered('panel open')
    await page.getByTestId('hide-panel').click()
    await page.getByTestId('show-panel').waitFor()
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.testid), 'show-panel')
    assert.equal(await page.locator('.studio-rail').evaluate((el) => el.inert), true)
    await page.waitForTimeout(280)
    const launchAfter = await checkLaunchCentered('panel hidden')
    assert.ok(Math.abs(launchAfter.x - launchBefore.x) <= 1, `Launch button moved when panel hid (${launchBefore.x} -> ${launchAfter.x})`)

    // Launch button stays in place after scrolling
    await page.evaluate(() => window.scrollTo(0, 400))
    await page.waitForTimeout(100)
    const launchScrolled = await checkLaunchCentered('scrolled')
    assert.ok(Math.abs(launchScrolled.y - launchAfter.y) <= 1, `Launch button moved vertically on scroll`)
    await page.evaluate(() => window.scrollTo(0, 0))

    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByTestId('show-panel').waitFor()
    await page.getByTestId('show-panel').click()
    await page.getByTestId('hide-panel').waitFor()
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.testid), 'hide-panel')

    // Theme toggle persists across reload
    const initialTheme = await page.evaluate(() => document.documentElement.dataset.theme)
    await page.getByTestId('theme-toggle').first().click()
    const nextTheme = await page.evaluate(() => document.documentElement.dataset.theme)
    assert.notEqual(nextTheme, initialTheme)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByTestId('home').waitFor()
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), nextTheme)

    // Launch button opens cards and returning restores focus to launch button
    await page.getByTestId('open-cards').click()
    await page.getByTestId('dashboard').waitFor()
    assert.equal(await page.locator('main').count(), 1)
    await page.getByTestId('to-home').click()
    await page.getByTestId('home').waitFor()
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.testid), 'open-cards')

    // Members has no redundant Dashboard button on desktop (>=1024px)
    await page.getByTestId('rail-members').click()
    await page.getByTestId('member').first().waitFor()
    assert.equal(await page.getByTestId('to-home').count(), 0)

    assert.ok(!(await overflows(page)), 'overflow at 1440x900')
    await done()
  })

  await check('empty state, error retry, and editorial simplified dashboard', async () => {
    const emptyRun = await setupContext(browser, { seedTraffic: false })
    await loginAs(emptyRun.page, 'admin')
    await emptyRun.page.getByTestId('traffic-empty').getByText('No visits recorded yet').waitFor()
    await emptyRun.done()

    const errRun = await setupContext(browser, { failTrafficOnce: true })
    await loginAs(errRun.page, 'admin')
    await errRun.page.getByTestId('traffic-error').waitFor()
    await errRun.page.getByTestId('traffic-retry').click()
    await errRun.page.getByTestId('kpi-visits').waitFor()
    await errRun.done()

    const edRun = await setupContext(browser)
    await loginAs(edRun.page, 'editorial')
    const navTexts = await edRun.page.locator('.studio-rail .rail-item-label').allInnerTexts()
    assert.deepEqual(navTexts, ['Dashboard'])
    assert.equal(await edRun.page.getByTestId('kpi-visits').count(), 0)
    assert.equal(await edRun.page.locator('.dash-now-btn').count(), 1)
    await edRun.done()
  })

  await check('responsive viewports (1024, 390, 320), mobile cards header, event dots touch target, and reduced motion', async () => {
    for (const [w, h] of [[1024, 768], [390, 844], [320, 568]]) {
      const { page, done } = await setupContext(browser, { viewport: { width: w, height: h }, reducedMotion: 'reduce' })
      await loginAs(page, 'admin')
      assert.ok(!(await overflows(page)), `dashboard overflow at ${w}x${h}`)

      if (w === 390) {
        const box = await page.getByTestId('open-cards').boundingBox()
        const diff = Math.abs(box.x + box.width / 2 - 390 / 2)
        assert.ok(diff <= 1, `390px launch button not centred (${diff.toFixed(2)}px off)`)

        const stageReady = () => page.waitForFunction(() => document.querySelector('[data-testid="dashboard"]')?.dataset.stage === 'ready')
        // Cards header AWS SBG Studio stays on one line
        await page.getByTestId('open-cards').click()
        await stageReady()
        const h1Rect = await page.locator('.stage-brand h1').evaluate((el) => {
          const style = getComputedStyle(el)
          const lh = parseFloat(style.lineHeight) || 24
          return { h: el.getBoundingClientRect().height, lh }
        })
        assert.ok(h1Rect.h <= h1Rect.lh * 1.45, `AWS SBG Studio wrapped onto multiple lines: ${JSON.stringify(h1Rect)}`)

        // Open Events -> Online: check 44px accent colour dots & Edit an event phone position beside title
        await page.getByTestId('studio-card').filter({ hasText: 'Showcase an event' }).click({ force: true })
        await page.getByRole('button', { name: 'Online', exact: true }).click()
        await page.getByTestId('card-continue').click()
        await page.getByTestId('event-studio').waitFor()
        const dotBox = await page.locator('.tile-colours button').first().boundingBox()
        assert.ok(dotBox.width >= 44 && dotBox.height >= 44, `Event dot touch target ${dotBox.width}x${dotBox.height} < 44`)

        // Saved quizzes empty state check
        await page.getByTestId('to-cards').click()
        await stageReady()
        await page.getByTestId('studio-card').filter({ hasText: 'Create a quiz' }).click({ force: true })
        await page.getByRole('button', { name: 'Proctored', exact: true }).click()
        await page.getByTestId('card-continue').click()
        await page.getByRole('navigation', { name: 'Quiz' }).getByRole('button', { name: 'Saved quizzes' }).click()
        await page.getByRole('heading', { name: 'No saved quizzes yet' }).waitFor()
      }
      await done()
    }
  })

  await check('main website posts private /traffic-live/hit on page load', async () => {
    const { page, trafficHits, done } = await setupContext(browser)
    // With navigator.webdriver=true (automated browser), no hit is sent
    await page.goto(SITE + '/journal.html', { waitUntil: 'load' })
    await page.waitForTimeout(250)
    assert.equal(trafficHits.length, 0)

    // For normal visitors (webdriver=false), page load posts /traffic-live/hit
    await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }))
    await page.goto(SITE + '/journal.html', { waitUntil: 'load' })
    await page.waitForTimeout(350)
    assert.ok(trafficHits.some((h) => h.page === 'journal' && h.visit === true), `Expected journal hit, got ${JSON.stringify(trafficHits)}`)
    await done()
  })
} finally {
  await browser.close()
}

process.exit(failed ? 1 : 0)
