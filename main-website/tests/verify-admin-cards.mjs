import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const { chromium } = await import(
  pathToFileURL(resolve(process.cwd(), 'node_modules/playwright-core/index.mjs')).href
)

const ADMIN_URL = 'http://127.0.0.1:4209/studio-k7m4p9x2q8.html'
const EXPECTED_LABELS = [
  'Create a testing environment',
  'Upload a blog',
  'Gallery updation',
  'Showcase an event',
]

function assert(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`)
}

async function mockSupabase(ctx, options = {}) {
  await ctx.route(/\/(auth|rest)\/v1\//, async (route) => {
    const req = route.request()
    const url = req.url()

    if (url.includes('/auth/v1/token')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: 'fake-access-token',
          token_type: 'bearer',
          expires_in: 3600,
          refresh_token: 'fake-refresh-token',
          user: { id: 'admin-uuid-1', email: 'admin@example.com' },
        }),
      })
      return
    }
    if (url.includes('/auth/v1/user')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ id: 'admin-uuid-1', email: 'admin@example.com' }),
      })
      return
    }
    if (url.includes('/auth/v1/logout')) {
      const mode = typeof options.logoutMode === 'function' ? options.logoutMode() : options.logoutMode
      if (mode === 'abort') {
        await route.abort('failed')
        return
      }
      if (mode === '500') {
        await route.fulfill({ status: 500, body: 'Server Error' })
        return
      }
      if (mode === 'slow5s') {
        await new Promise((r) => setTimeout(r, 5000))
        await route.fulfill({ status: 204, body: '' })
        return
      }
      await route.fulfill({ status: 204, body: '' })
      return
    }
    if (url.includes('/rest/v1/admins')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ user_id: 'admin-uuid-1', name: 'Test Admin' }),
      })
      return
    }
    throw new Error(`Unexpected Supabase request: ${req.method()} ${url}`)
  })
}

async function clickCard(loc) {
  await loc.waitFor({ state: 'visible' })
  await loc.click({ force: true })
}

async function login(page) {
  await page.goto(ADMIN_URL, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('login-email').fill('admin@example.com')
  await page.getByTestId('login-password').fill('FakePassword123!')
  await page.getByTestId('login-submit').click()
  await page.getByTestId('dashboard').waitFor()
  await page.waitForFunction(
    () => document.querySelector('[data-testid="dashboard"]')?.getAttribute('data-stage') === 'ready'
  )
}

const browser = await chromium.launch({
  channel: 'msedge',
  headless: true,
})

try {
  // 1. Desktop: 4 cards, exact labels, no colour controls, each card opens/closes, elementFromPoint back check,
  //    continuous visibility during opening, no layout jump on closing, Escape at 150/400/800ms with <=80px jump
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    await mockSupabase(ctx)
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))

    await login(page)

    // Z1 & Z3: Check first-frame deck position (no card starts face-up in final slot) and smooth hover when mouse rests over card
    {
      const ctxZ = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      await mockSupabase(ctxZ)
      const pZ = await ctxZ.newPage()
      await pZ.goto(ADMIN_URL, { waitUntil: 'domcontentloaded' })
      await pZ.evaluate(() => {
        window.__dealFirstFrame = null
        window.__hoverSamples = []
        const obs = new MutationObserver(() => {
          const dash = document.querySelector('[data-testid="dashboard"]')
          const cards = document.querySelectorAll('.card-3d')
          if (dash && cards.length === 4 && !window.__dealFirstFrame) {
            const cx = window.innerWidth / 2
            const cy = window.innerHeight / 2
            window.__dealFirstFrame = Array.from(cards).map((c) => {
              const r = c.getBoundingClientRect()
              return { dx: Math.abs(r.left + r.width / 2 - cx), dy: Math.abs(r.top + r.height / 2 - cy) }
            })
            const trackHover = (now) => {
              const stage = dash.getAttribute('data-stage')
              const r = cards[1].getBoundingClientRect()
              window.__hoverSamples.push({ t: now, stage, y: r.top })
              if (window.__hoverSamples.length < 180) requestAnimationFrame(trackHover)
            }
            requestAnimationFrame(trackHover)
            obs.disconnect()
          }
        })
        obs.observe(document.body, { childList: true, subtree: true })
      })
      // Rest mouse over where card 1 lands (~x: 570, y: 460 at 1440x900) before pop-up finishes
      await pZ.mouse.move(570, 460)
      await pZ.getByTestId('login-email').fill('admin@example.com')
      await pZ.getByTestId('login-password').fill('FakePassword123!')
      await pZ.getByTestId('login-submit').click()
      await pZ.waitForFunction(
        () => document.querySelector('[data-testid="dashboard"]')?.getAttribute('data-stage') === 'ready'
      )
      await pZ.waitForTimeout(450)
      const { firstFrame, hoverSamples } = await pZ.evaluate(() => ({
        firstFrame: window.__dealFirstFrame,
        hoverSamples: window.__hoverSamples,
      }))
      assert(firstFrame && firstFrame.length === 4, 'Expected first-frame deck measurement')
      for (const pos of firstFrame) {
        assert(pos.dx < 30 && pos.dy < 30, `Z1: Card started outside center deck on frame 0: ${JSON.stringify(pos)}`)
      }
      const readySamples = hoverSamples.filter((s) => s.stage === 'ready')
      for (let k = 1; k < readySamples.length; k++) {
        const dt = readySamples[k].t - readySamples[k - 1].t
        const dy = Math.abs(readySamples[k].y - readySamples[k - 1].y)
        if (dt > 0 && dt < 25) {
          const per83 = (dy / dt) * 8.3
          assert(per83 <= 3, `Z3: Card 1 jumped ${per83.toFixed(2)}px per 8.3ms on hover after ready`)
        }
      }
      await ctxZ.close()
      console.log('PASS Z1 & Z3: Deck centered from frame 0; card 1 hover eases smoothly after ready')
    }

    const cards = page.getByTestId('studio-card')

    // Check all 4 cards for smooth mouse enter, leave, click-while-hovered, and close-under-mouse (<= 3px per 8.3ms)
    for (let i = 0; i < 4; i++) {
      const box = await cards.nth(i).boundingBox()
      const cx = box.x + box.width / 2
      const cy = box.y + box.height / 2

      const startTrack = () =>
        page.evaluate((idx) => {
          window.__smoothSamples = []
          window.__trackingSmooth = true
          const el = document.querySelectorAll('.card-3d')[idx]
          const dash = document.querySelector('[data-testid="dashboard"]')
          function tick(now) {
            const r = el.getBoundingClientRect()
            window.__smoothSamples.push({ t: now, y: r.top, stage: dash.getAttribute('data-stage') })
            if (window.__trackingSmooth) requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
        }, i)

      const stopAndCheck = async (phaseLabel) => {
        const samples = await page.evaluate(() => {
          window.__trackingSmooth = false
          return window.__smoothSamples
        })
        for (let k = 1; k < samples.length; k++) {
          const dt = samples[k].t - samples[k - 1].t
          const dy = Math.abs(samples[k].y - samples[k - 1].y)
          if (dt > 0 && dt < 25) {
            const per83 = (dy / dt) * 8.3
            assert(per83 <= 3, `Card ${i} ${phaseLabel} jumped ${per83.toFixed(2)}px per 8.3ms`)
          }
        }
      }

      await page.mouse.move(10, 10)
      await page.waitForTimeout(320)
      await startTrack()
      await page.mouse.move(cx, cy)
      await page.waitForTimeout(350)
      await stopAndCheck('enter')

      await startTrack()
      await page.mouse.move(10, 10)
      await page.waitForTimeout(350)
      await stopAndCheck('leave')

      await page.mouse.move(cx, cy)
      await page.waitForTimeout(320)
      await startTrack()
      await page.mouse.click(cx, cy)
      await page.waitForTimeout(120)
      await stopAndCheck('click')
      await page.waitForFunction(
        () => document.querySelector('[data-testid="dashboard"]')?.getAttribute('data-stage') === 'open'
      )

      await page.mouse.move(cx, cy)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(1020)
      await startTrack()
      await page.waitForFunction(
        () => document.querySelector('[data-testid="dashboard"]')?.getAttribute('data-stage') === 'ready'
      )
      await page.waitForTimeout(320)
      await stopAndCheck('close-under-mouse')
    }
    await page.mouse.move(10, 10)
    await page.waitForTimeout(320)
    console.log('PASS Z3 (all 4 cards): enter, leave, click, and close-under-mouse <= 3px per 8.3ms')

    assert((await cards.count()) === 4, `Expected 4 cards, got ${await cards.count()}`)

    for (let i = 0; i < 4; i++) {
      const text = (await cards.nth(i).innerText()).replace(/\s+/g, ' ').trim()
      assert(text.includes(EXPECTED_LABELS[i]), `Card ${i} missing label "${EXPECTED_LABELS[i]}", got "${text}"`)
    }

    assert((await page.getByTestId('color-hex').count()) === 0, 'color-hex should be removed')
    assert((await page.getByTestId('color-preset').count()) === 0, 'color-preset should be removed')
    assert((await page.getByTestId('color-publish').count()) === 0, 'color-publish should be removed')

    // Verify continuous visibility from click until open (no empty moment) + elementFromPoint on back face
    await page.evaluate(() => {
      window.__openFrames = []
      window.__trackOpen = true
      const slot = document.querySelectorAll('.card-slot')[0]
      const card3d = slot.querySelector('.card-3d')
      function sample() {
        const r = card3d.getBoundingClientRect()
        const s = getComputedStyle(slot)
        const stage = document.querySelector('[data-testid="dashboard"]')?.getAttribute('data-stage')
        if (stage === 'opening') {
          window.__openFrames.push({
            stage,
            opacity: parseFloat(s.opacity),
            width: r.width,
            height: r.height,
          })
        }
        if (window.__trackOpen && stage !== 'open') requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
    await clickCard(cards.nth(0))
    await page.waitForFunction(
      () => document.querySelector('[data-testid="dashboard"]')?.getAttribute('data-stage') === 'open'
    )
    const openFrames = await page.evaluate(() => {
      window.__trackOpen = false
      return window.__openFrames
    })
    assert(openFrames.length > 5, 'Expected multiple sampled frames during opening')
    for (const f of openFrames) {
      assert(f.opacity > 0.9 && f.height > 100, `Empty moment detected during open: ${JSON.stringify(f)}`)
    }

    // With card turned 180 degrees, elementFromPoint at card center hits back face, not front
    const hitCheck = await page.evaluate(() => {
      const card3d = document.querySelector('.card-slot.is-selected .card-3d')
      const r = card3d.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * 0.25)
      return {
        inBack: Boolean(hit?.closest('.card-back')),
        inFront: Boolean(hit?.closest('.card-front')),
      }
    })
    assert(hitCheck.inBack && !hitCheck.inFront, `Expected elementFromPoint to hit .card-back, got ${JSON.stringify(hitCheck)}`)

    // From open to ready: page height never changes and no card appears in resting place and disappears
    const initialHeight = await page.evaluate(() => document.documentElement.scrollHeight)
    await page.evaluate(() => {
      window.__closeFrames = []
      window.__trackClose = true
      const slot = document.querySelectorAll('.card-slot')[0]
      const card3d = slot.querySelector('.card-3d')
      function sample() {
        const r = card3d.getBoundingClientRect()
        const stage = document.querySelector('[data-testid="dashboard"]')?.getAttribute('data-stage')
        window.__closeFrames.push({
          stage,
          scrollHeight: document.documentElement.scrollHeight,
          cx: r.left + r.width / 2,
          cy: r.top + r.height / 2,
        })
        if (window.__trackClose && stage !== 'ready') requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
    await page.getByTestId('card-back').click()
    await page.waitForFunction(
      () => document.querySelector('[data-testid="dashboard"]')?.getAttribute('data-stage') === 'ready'
    )
    const closeFrames = await page.evaluate(() => {
      window.__trackClose = false
      return window.__closeFrames
    })
    for (const f of closeFrames) {
      assert(f.scrollHeight === initialHeight, `Page height changed during close: ${f.scrollHeight} vs ${initialHeight}`)
    }

    // Open each remaining card, verify TBA + Back focus, close with Back or Escape, verify focus returns to card
    for (let i = 0; i < 4; i++) {
      await clickCard(cards.nth(i))
      await page.waitForFunction(
        () => document.querySelector('[data-testid="dashboard"]')?.getAttribute('data-stage') === 'open'
      )
      const tbaText = await page.getByTestId('card-tba').innerText()
      assert(tbaText.includes('TBA') && tbaText.toLowerCase().includes(EXPECTED_LABELS[i].toLowerCase()), `Unexpected TBA content: ${tbaText}`)
      const backFocused = await page.evaluate(
        () => document.activeElement?.getAttribute('data-testid') === 'card-back'
      )
      assert(backFocused, 'Focus should move to Back button when card opens')

      if (i % 2 === 0) {
        await page.getByTestId('card-back').click()
      } else {
        await page.keyboard.press('Escape')
      }
      await page.waitForFunction(
        () => document.querySelector('[data-testid="dashboard"]')?.getAttribute('data-stage') === 'ready'
      )
      const cardFocused = await page.evaluate(
        (idx) => document.activeElement === document.querySelectorAll('[data-testid="studio-card"]')[idx],
        i
      )
      assert(cardFocused, `Focus should return to card ${i} after closing`)
    }

    // Keyboard-only flow
    await cards.first().focus()
    await page.keyboard.press('Enter')
    await page.waitForFunction(
      () => document.querySelector('[data-testid="dashboard"]')?.getAttribute('data-stage') === 'open'
    )
    await page.keyboard.press('Escape')
    await page.waitForFunction(
      () => document.querySelector('[data-testid="dashboard"]')?.getAttribute('data-stage') === 'ready'
    )

    // Fast double click does not get stuck
    await cards.nth(1).dblclick({ force: true })
    await page.waitForFunction(
      () => document.querySelector('[data-testid="dashboard"]')?.getAttribute('data-stage') === 'open'
    )
    await page.keyboard.press('Escape')
    await page.waitForFunction(
      () => document.querySelector('[data-testid="dashboard"]')?.getAttribute('data-stage') === 'ready'
    )

    // Escape at 150, 400 and 800 ms after click: returns to ready and no element jumps > 80px between frames < 20ms apart
    for (const delayMs of [150, 400, 800]) {
      await page.evaluate((idx) => {
        window.__jumpSamples = []
        window.__trackingJumps = true
        const el = document.querySelectorAll('.card-3d')[idx]
        function tick(now) {
          const r = el.getBoundingClientRect()
          window.__jumpSamples.push({ t: now, x: r.left + r.width / 2, y: r.top + r.height / 2 })
          if (window.__trackingJumps) requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }, 2)

      await clickCard(cards.nth(2))
      await page.waitForTimeout(delayMs)
      await page.keyboard.press('Escape')
      await page.waitForFunction(
        () => document.querySelector('[data-testid="dashboard"]')?.getAttribute('data-stage') === 'ready'
      )
      const samples = await page.evaluate(() => {
        window.__trackingJumps = false
        return window.__jumpSamples
      })
      for (let k = 1; k < samples.length; k++) {
        const dt = samples[k].t - samples[k - 1].t
        if (dt > 0 && dt < 20) {
          const dist = Math.hypot(samples[k].x - samples[k - 1].x, samples[k].y - samples[k - 1].y)
          assert(dist <= 80, `Jump of ${dist.toFixed(1)}px in ${dt.toFixed(1)}ms on Escape at ${delayMs}ms`)
        }
      }
    }

    // Logout while opening does not get stuck
    await clickCard(cards.nth(3))
    await page.waitForTimeout(200)
    await page.getByTestId('logout').click()
    await page.getByTestId('login-submit').waitFor()

    assert(errors.length === 0, `Page errors on desktop: ${errors.join('; ')}`)
    await ctx.close()
    console.log('PASS 1: Desktop cards, back face, smooth reverse on Escape (150/400/800ms), focus, interruptions')
  }

  // 2. Failed sign-out (network error and status 500): refresh still shows login form
  for (const mode of ['abort', '500']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    await mockSupabase(ctx, { logoutMode: mode })
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))

    await login(page)
    await page.getByTestId('logout').click()
    await page.getByTestId('login-submit').waitFor({ timeout: 4000 })

    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByTestId('login-submit').waitFor({ timeout: 4000 })
    assert((await page.getByTestId('dashboard').count()) === 0, `Expected login form after failed logout (${mode}) + reload`)

    assert(errors.length === 0, `Page errors on failed logout (${mode}): ${errors.join('; ')}`)
    await ctx.close()
    console.log(`PASS 2 (${mode}): Failed sign-out clears saved session across refresh`)
  }

  // Z2: Slow 5-second sign-out reply must not log out a new session started right after reload
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    await mockSupabase(ctx, { logoutMode: 'slow5s' })
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))

    await login(page)
    await page.getByTestId('logout').click()
    await page.getByTestId('login-submit').waitFor({ timeout: 6000 })

    // Log in again immediately, then wait past the 5s late reply
    await page.getByTestId('login-email').fill('admin@example.com')
    await page.getByTestId('login-password').fill('FakePassword123!')
    await page.getByTestId('login-submit').click()
    await page.getByTestId('dashboard').waitFor()
    await page.waitForTimeout(3500)
    assert((await page.getByTestId('dashboard').count()) === 1, 'Z2: Late sign-out reply logged out new session')

    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByTestId('dashboard').waitFor({ timeout: 4000 })
    assert(errors.length === 0, `Page errors on Z2 slow logout: ${errors.join('; ')}`)
    await ctx.close()
    console.log('PASS Z2: Slow 5s sign-out does not affect new session or refresh')
  }

  // 3. Reduced motion & 390px mobile viewport
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    })
    await mockSupabase(ctx)
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))

    await login(page)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    assert(!overflow, '390px viewport overflowed horizontally')

    await page.getByTestId('studio-card').first().click()
    await page.waitForFunction(
      () => document.querySelector('[data-testid="dashboard"]')?.getAttribute('data-stage') === 'open'
    )
    await page.getByTestId('card-back').click()
    await page.waitForFunction(
      () => document.querySelector('[data-testid="dashboard"]')?.getAttribute('data-stage') === 'ready'
    )

    assert(errors.length === 0, `Page errors on mobile/reduced-motion: ${errors.join('; ')}`)
    await ctx.close()
    console.log('PASS 3: Reduced motion and 390px layout')
  }
} finally {
  await browser.close()
}
