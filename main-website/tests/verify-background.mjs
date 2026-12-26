import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const { chromium } = await import(
  pathToFileURL(resolve(process.cwd(), 'node_modules/playwright-core/index.mjs')).href
)

const MAIN_URL = 'http://127.0.0.1:4208'

function assert(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`)
}

const browser = await chromium.launch({
  channel: 'msedge',
  headless: true,
  args: ['--enable-webgl', '--ignore-gpu-blocklist'],
})

try {
  // 1. Default colour leaves --custom-bg unset on Home, Team, Gallery
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const errors = []
    await ctx.route(/\/(auth|rest)\/v1\//, async (route) => {
      const url = route.request().url()
      if (url.includes('/rest/v1/site_settings')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([{ background_color: '#0b0c0e' }]),
        })
        return
      }
      throw new Error(`Unexpected Supabase request: ${url}`)
    })

    for (const path of ['/', '/team.html', '/gallery.html']) {
      const page = await ctx.newPage()
      page.on('pageerror', (e) => errors.push(`${path}: ${e.message}`))
      await page.goto(`${MAIN_URL}${path}`, { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(800)
      const customBg = await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--custom-bg').trim()
      )
      assert(customBg === '', `Expected --custom-bg unset on ${path}, got "${customBg}"`)
      await page.close()
    }
    assert(errors.length === 0, `Page errors on default check: ${errors.join('; ')}`)
    await ctx.close()
    console.log('PASS 1: Default colour leaves --custom-bg unset on Home, Team, Gallery')
  }

  // 2. Custom colour reaches Home, Events, Team, Gallery
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const errors = []
    await ctx.route(/\/(auth|rest)\/v1\//, async (route) => {
      const url = route.request().url()
      if (url.includes('/rest/v1/site_settings')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([{ background_color: '#10233a' }]),
        })
        return
      }
      throw new Error(`Unexpected Supabase request: ${url}`)
    })

    // Home + Events
    const home = await ctx.newPage()
    home.on('pageerror', (e) => errors.push(`home: ${e.message}`))
    await home.goto(`${MAIN_URL}/`, { waitUntil: 'domcontentloaded' })
    await home.waitForFunction(
      () => getComputedStyle(document.documentElement).getPropertyValue('--custom-bg').trim() === '#10233a'
    )
    await home.waitForFunction(() => document.querySelector('.loader-shell')?.dataset.phase === 'cloud')
    await home.locator('.loader-interaction').click()
    await home.waitForFunction(() => document.querySelector('.loader-shell')?.dataset.phase === 'landing')
    await home.waitForTimeout(500)
    const eventsBg = await home.evaluate(() =>
      getComputedStyle(document.querySelector('.genome-scene')).backgroundColor
    )
    const eventsVar = await home.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--events-bg').trim()
    )
    assert(eventsVar.includes('#10233a'), `Expected --events-bg to include #10233a, got "${eventsVar}"`)
    assert(eventsBg !== '', 'Expected .genome-scene computed background')
    await home.close()

    // Team + Gallery
    for (const path of ['/team.html', '/gallery.html']) {
      const page = await ctx.newPage()
      page.on('pageerror', (e) => errors.push(`${path}: ${e.message}`))
      await page.goto(`${MAIN_URL}${path}`, { waitUntil: 'domcontentloaded' })
      await page.waitForFunction(
        () => getComputedStyle(document.documentElement).getPropertyValue('--custom-bg').trim() === '#10233a'
      )
      await page.close()
    }

    assert(errors.length === 0, `Page errors on custom colour check: ${errors.join('; ')}`)
    await ctx.close()
    console.log('PASS 2: Custom colour #10233a reaches Home, Events, Team, Gallery')
  }

  // 3 & 4. Valid preview works on all 3 pages with no Supabase request and no localStorage write; invalid preview ignored
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const errors = []
    let supabaseCalls = 0
    await ctx.route(/\/(auth|rest)\/v1\//, async (route) => {
      supabaseCalls++
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{ background_color: '#0b0c0e' }]),
      })
    })

    for (const path of ['/', '/team.html', '/gallery.html']) {
      const page = await ctx.newPage()
      page.on('pageerror', (e) => errors.push(`${path} preview: ${e.message}`))
      await page.goto(`${MAIN_URL}${path}?preview-bg=10233a`, { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(600)
      const customBg = await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--custom-bg').trim()
      )
      const stored = await page.evaluate(() => localStorage.getItem('aws_sbg_bg_color'))
      const bannerText = await page.locator('[data-preview-bg-banner]').innerText()
      assert(customBg === '#10233a', `Expected preview #10233a on ${path}, got "${customBg}"`)
      assert(stored === null, `Expected localStorage untouched on preview, got "${stored}"`)
      assert(bannerText.includes('Preview only. Not published.'), `Missing preview banner on ${path}`)
      await page.close()
    }
    assert(supabaseCalls === 0, `Expected 0 Supabase calls during preview, got ${supabaseCalls}`)

    // Invalid preview ignored
    const invalidPage = await ctx.newPage()
    invalidPage.on('pageerror', (e) => errors.push(`invalid preview: ${e.message}`))
    await invalidPage.goto(`${MAIN_URL}/team.html?preview-bg=zzzzzz`, { waitUntil: 'domcontentloaded' })
    await invalidPage.waitForTimeout(600)
    const invalidCustom = await invalidPage.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--custom-bg').trim()
    )
    const bannerCount = await invalidPage.locator('[data-preview-bg-banner]').count()
    assert(invalidCustom === '', `Expected invalid preview ignored, got "${invalidCustom}"`)
    assert(bannerCount === 0, 'Expected no preview banner for invalid preview-bg')
    await invalidPage.close()

    assert(errors.length === 0, `Page errors on preview check: ${errors.join('; ')}`)
    await ctx.close()
    console.log('PASS 3 & 4: Valid preview works with 0 Supabase calls; invalid preview ignored')
  }

  // 5. Failed request keeps saved colour
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    await ctx.addInitScript(() => {
      localStorage.setItem('aws_sbg_bg_color', '#22132e')
    })
    await ctx.route(/\/(auth|rest)\/v1\//, async (route) => {
      await route.fulfill({ status: 500, body: 'Server Error' })
    })
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(`${MAIN_URL}/team.html`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(600)
    const customBg = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--custom-bg').trim()
    )
    const stored = await page.evaluate(() => localStorage.getItem('aws_sbg_bg_color'))
    assert(customBg === '#22132e', `Expected saved colour #22132e on failure, got "${customBg}"`)
    assert(stored === '#22132e', `Expected localStorage to keep #22132e, got "${stored}"`)
    assert(errors.length === 0, `Page errors on failed request check: ${errors.join('; ')}`)
    await ctx.close()
    console.log('PASS 5: Failed Supabase request keeps saved colour')
  }
} finally {
  await browser.close()
}
