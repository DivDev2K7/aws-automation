// Checks the gallery editor and that its photos reach the 3D wall, using the real server code on a local database.
// Needs the admin page on port 4209 (`npm run demo` in admin-page/) and the built website (`npm run preview -- --port 4208`).
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createApi } from '../../admin-page/server/api.mjs'
import { PRACTICE_LOGINS, createPracticeDb } from '../../admin-page/server/practice.mjs'

const ADMIN = 'http://127.0.0.1:4209/studio-k7m4p9x2q8.html'
const SITE = process.env.SITE_TEST_URL || 'http://127.0.0.1:4208'
const RED = [230, 20, 20], BLUE = [20, 20, 230], GREEN = [20, 200, 20]

async function open(browser, { viewport = { width: 1280, height: 800 }, option = 'Tiles', ...options } = {}) {
  const db = await createPracticeDb()
  const api = createApi({ members: db, studio: db, secret: 'x'.repeat(32), practiceLogins: PRACTICE_LOGINS })
  const net = { down: false, block: null, sends: 0, sendsAllowed: Infinity }
  let cookie = ''
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce', ...options })
  await context.route((url) => /^\/(api|journal-live|gallery-live)\//.test(url.pathname), async (route) => {
    const req = route.request()
    const { pathname, search } = new URL(req.url())
    if (net.down || net.block?.test(pathname) || (req.method() === 'POST' && pathname === '/api/gallery' && ++net.sends > net.sendsAllowed)) return route.abort('failed')
    const reply = await api.handle({ method: req.method(), url: pathname + search, body: req.postData(), headers: { host: 'studio', origin: 'http://studio', cookie } })
    if (reply.cookie) cookie = reply.cookie.split(';')[0]
    return route.fulfill({ status: reply.status, contentType: reply.type ?? 'application/json', body: reply.bytes ?? JSON.stringify(reply.body) })
  })
  const errors = []
  context.on('page', (p) => {
    p.setDefaultTimeout(15000)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && errors.push(m.text()))
  })
  const page = await context.newPage()
  await page.goto(ADMIN)
  await page.getByTestId('login-admin').click()
  await page.getByTestId('open-cards').click()
  const stage = (name) => page.waitForFunction((s) => document.querySelector('[data-testid=dashboard]')?.dataset.stage === s, name)
  await stage('ready')
  await page.getByTestId('studio-card').filter({ hasText: 'Gallery' }).click({ force: true })
  await stage('open')
  await page.getByRole('button', { name: option, exact: true }).click()
  await page.getByTestId('card-continue').click()
  await page.getByTestId('gallery-studio').waitFor()
  return { page, context, db, net, done: async () => { assert.deepEqual(errors, []); await context.close(); await db.close() } }
}
const button = (page, name) => page.getByRole('button', { name, exact: true })
const twice = async (page, first, second) => { await button(page, first).click(); await button(page, second).click() }
const says = (page, text) => page.getByTestId('wall-message').getByText(text, { exact: true }).waitFor()
const tileCount = (page, n) => page.getByTestId('wall-count').getByText(`${n} photos.`).waitFor()
const overflows = (page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)

// A PNG made of colour bands, left to right.
async function picture(page, name, bands, width = 1600, height = 1000) {
  const data = await page.evaluate(([bands, width, height]) => {
    const c = document.createElement('canvas')
    c.width = width
    c.height = height
    const pen = c.getContext('2d')
    bands.forEach((rgb, i) => { pen.fillStyle = `rgb(${rgb})`; pen.fillRect((i * width) / bands.length, 0, width / bands.length + 1, height) })
    return c.toDataURL('image/png').split(',')[1]
  }, [bands, width, height])
  return { name, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') }
}
// How much of the screen is close to a colour's hue, from 0 to 1.
async function share(page, [r, g, b], clip) {
  const shot = (await page.screenshot({ clip })).toString('base64')
  return page.evaluate(async ([shot, want]) => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + shot)).blob())
    const c = new OffscreenCanvas(image.width, image.height).getContext('2d')
    c.drawImage(image, 0, 0)
    const { data } = c.getImageData(0, 0, image.width, image.height)
    const main = want.indexOf(Math.max(...want))
    let n = 0
    for (let i = 0; i < data.length; i += 4) if (data[i + main] > 90 && [0, 1, 2].every((k) => k === main || data[i + k] < data[i + main] * 0.45)) n++
    return n / (data.length / 4)
  }, [shot, [r, g, b]])
}
async function until(check, text) {
  const end = Date.now() + 15000
  let seen
  while (Date.now() < end) { if (await check((seen = {}))) return; await new Promise((r) => setTimeout(r, 250)) }
  assert.fail(text)
}
async function openWall(context, photos) {
  const site = await context.newPage()
  await site.goto(SITE + '/gallery.html')
  await site.getByText(`${photos} photos from our events`).waitFor({ state: 'attached' })
  await site.locator('.gallery-webgl canvas').waitFor()
  return site
}
const MIDDLE = { x: 540, y: 240, width: 200, height: 120 } // the first photo, straight ahead

const checks = {
  async 'replace a tile, see it on the 3D wall and up close, then go back to the original'(browser) {
    const { page, context, done } = await open(browser)
    await tileCount(page, 62)
    await page.getByTestId('wall-tile').first().click()
    await page.getByTestId('wall-file').setInputFiles(await picture(page, 'red.png', [RED]))
    await twice(page, 'Replace on website', 'Confirm replace')
    await says(page, 'Replaced on the website.')
    const site = await openWall(context, 62)
    await until(async () => (await share(site, RED, MIDDLE)) > 0.8, 'the first tile is not red')
    await site.mouse.click(640, 300)
    await site.getByRole('dialog', { name: 'Event photo 1 of 62' }).waitFor()
    await until(async () => (await share(site, RED, MIDDLE)) > 0.8, 'the opened photo is not red')
    await site.keyboard.press('ArrowRight')
    await site.getByRole('dialog', { name: 'Event photo 2 of 62' }).waitFor()
    await until(async () => (await share(site, RED, MIDDLE)) < 0.1, 'the second photo is red')
    await twice(page, 'Go back to original', 'Confirm')
    await says(page, 'Back to the original.')
    const again = await openWall(context, 62)
    await again.waitForTimeout(2500)
    assert.ok((await share(again, RED, MIDDLE)) < 0.1)
    await done()
  },

  async 'add two photos: each gets a tile, the last opens as number 64, and one can be taken off'(browser) {
    const { page, context, done } = await open(browser, { option: 'Photo upload' })
    await page.getByTestId('wall-file').setInputFiles([await picture(page, 'blue.png', [BLUE]), await picture(page, 'green.png', [GREEN]), { name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('no') }])
    await page.getByRole('alert').getByText(/Could not read bad\.png/).waitFor()
    await twice(page, 'Add 2 photos to website', 'Confirm add')
    await says(page, '2 photos added to the wall.')
    await tileCount(page, 64)
    let site = await openWall(context, 64)
    await until(async () => (await share(site, GREEN)) > 0.005, 'the new photo is not on the wall')
    assert.ok((await share(site, BLUE)) > 0.0005, 'the other new photo is not on the wall')
    await site.mouse.click(640, 300)
    await site.getByRole('dialog', { name: 'Event photo 1 of 64' }).waitFor()
    await site.keyboard.press('ArrowLeft')
    await site.getByRole('dialog', { name: 'Event photo 64 of 64' }).waitFor()
    await until(async () => (await share(site, GREEN, MIDDLE)) > 0.8, 'photo 64 is not green')
    await site.keyboard.press('ArrowLeft')
    await until(async () => (await share(site, BLUE, MIDDLE)) > 0.8, 'photo 63 is not blue')
    await page.getByTestId('wall-tile').last().click()
    await twice(page, 'Take off the wall', 'Confirm')
    await says(page, 'Taken off the wall.')
    await tileCount(page, 63)
    await openWall(context, 63)
    await done()
  },

  async 'a wide photo is cropped where the slider says'(browser) {
    const { page, db, done } = await open(browser)
    await page.getByTestId('wall-tile').nth(3).click()
    await page.getByTestId('wall-file').setInputFiles(await picture(page, 'wide.png', [RED, GREEN, BLUE], 4800, 1000))
    await page.getByRole('slider', { name: 'Move the picture left or right' }).fill('1')
    const preview = await page.getByAltText('Preview of wide.png').boundingBox()
    await page.getByAltText('Preview of wide.png').scrollIntoViewIfNeeded()
    assert.ok((await share(page, BLUE, { ...(await page.getByAltText('Preview of wide.png').boundingBox()), height: Math.min(preview.height, 200) })) > 0.9, 'the preview does not match')
    await twice(page, 'Replace on website', 'Confirm replace')
    await says(page, 'Replaced on the website.')
    await page.getByTestId('wall-current').evaluate((i) => i.decode())
    const { rows: [{ spot, id }] } = await db.query('select spot, id from gallery_photos')
    assert.equal(spot, 3)
    const got = await page.evaluate(async (id) => {
      const i = await createImageBitmap(await (await fetch('/gallery-live/' + id)).blob())
      const c = new OffscreenCanvas(i.width, i.height).getContext('2d')
      c.drawImage(i, 0, 0)
      return [i.width, i.height, ...[20, 1260].map((x) => { const [r, , b] = c.getImageData(x, 400, 1, 1).data; return b > 180 && r < 60 })]
    }, id)
    assert.deepEqual(got, [1280, 800, true, true])
    await done()
  },

  async 'connection lost halfway: sent photos stay, the rest can be tried again'(browser) {
    const { page, net, done } = await open(browser, { option: 'Photo upload' })
    await page.getByTestId('wall-file').setInputFiles([await picture(page, 'a.png', [RED]), await picture(page, 'b.png', [BLUE])])
    net.sendsAllowed = 1
    await twice(page, 'Add 2 photos to website', 'Confirm add')
    await page.getByRole('alert').getByText(/Could not reach the server.*1 photo not added yet/).waitFor()
    assert.equal(await page.getByTestId('wall-chosen').count(), 1)
    net.sendsAllowed = Infinity
    await twice(page, 'Add 1 photo to website', 'Confirm add')
    await tileCount(page, 64)
    await done()
  },

  async 'Studio unreachable, or a picture missing: the wall still opens'(browser) {
    const { page, context, db, net, done } = await open(browser, { option: 'Photo upload' })
    await page.getByTestId('wall-file').setInputFiles([await picture(page, 'a.png', [RED]), await picture(page, 'b.png', [BLUE])])
    await twice(page, 'Add 2 photos to website', 'Confirm add')
    await tileCount(page, 64)
    const { rows: [{ id }] } = await db.query('select id from gallery_photos order by created_at limit 1')
    net.block = new RegExp(`^/gallery-live/${id}`)
    await openWall(context, 63)
    net.block = /^\/gallery-live\//
    await openWall(context, 62)
    await done()
  },

  async 'two admins on one tile: the second is told, not overwritten'(browser) {
    const { page, db, done } = await open(browser)
    await page.getByTestId('wall-tile').nth(1).click()
    await db.query(`insert into gallery_photos (spot, type, data, small, added_by) values (1, 'image/jpeg', 'x', 'x', 'them')`)
    await page.getByTestId('wall-file').setInputFiles(await picture(page, 'mine.png', [RED]))
    await twice(page, 'Replace on website', 'Confirm replace')
    await page.getByRole('alert').getByText(/Someone else changed this tile/).waitFor()
    assert.equal((await db.query('select added_by from gallery_photos')).rows[0].added_by, 'them')
    await done()
  },

  async 'a full wall of 132 photos, and small screens fit'(browser) {
    for (const width of [320, 390, 768]) {
      const { page, done } = await open(browser, { viewport: { width, height: 800 } })
      await page.getByTestId('wall-tile').nth(61).waitFor()
      assert.equal(await overflows(page), false, 'wall ' + width)
      await page.getByTestId('wall-tile').first().click()
      await page.getByTestId('wall-file').setInputFiles(await picture(page, 'tall.png', [RED], 600, 1800))
      await page.getByRole('slider', { name: 'Move the picture up or down' }).waitFor()
      assert.equal(await overflows(page), false, 'tile ' + width)
      await done()
    }
    const { page, context, db, done } = await open(browser, { option: 'Photo upload' })
    await page.getByTestId('wall-file').setInputFiles(await picture(page, 'g.png', [GREEN]))
    await twice(page, 'Add 1 photo to website', 'Confirm add')
    await tileCount(page, 63)
    await db.query(`insert into gallery_photos (type, data, small, added_by) select type, data, small, added_by from gallery_photos, generate_series(1, 69)`)
    const site = await openWall(context, 132)
    await site.mouse.click(640, 300)
    await site.keyboard.press('ArrowLeft')
    await site.getByRole('dialog', { name: 'Event photo 132 of 132' }).waitFor()
    await until(async () => (await share(site, GREEN, MIDDLE)) > 0.8, 'photo 132 is not green')
    await done()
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
