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
  await page.getByTestId('any-login').click()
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
// The editor's canvas, in tile pixels (1280 by 800).
const canvasData = (page, make, arg) => page.getByTestId('tile-canvas').evaluate(make, arg)
const dot = (page, x, y) => canvasData(page, (c, [x, y]) => [...c.getContext('2d').getImageData(x, y, 1, 1).data].slice(0, 3), [x, y])
const near = (got, want) => got.every((n, i) => Math.abs(n - want[i]) < 30)
const ink = (page, rgb) => canvasData(page, (c, rgb) => {
  const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height)
  let n = 0, x = 0, y = 0
  for (let i = 0; i < data.length; i += 4) if (rgb.every((v, k) => Math.abs(data[i + k] - v) < 20)) { n++; x += (i / 4) % c.width; y += Math.floor(i / 4 / c.width) }
  return { n, x: x / n, y: y / n }
}, rgb)
async function spot(page, x, y) {
  const b = await page.getByTestId('tile-canvas').boundingBox()
  return { x: (x / 1280) * b.width, y: (y / 800) * b.height }
}
async function dragOn(page, from, to) {
  await page.getByTestId('tile-canvas').scrollIntoViewIfNeeded()
  const b = await page.getByTestId('tile-canvas').boundingBox()
  const on = ([x, y]) => [b.x + (x / 1280) * b.width, b.y + (y / 800) * b.height]
  await page.mouse.move(...on(from))
  await page.mouse.down()
  await page.mouse.move(...on(to), { steps: 8 })
  await page.mouse.up()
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

  async 'photo: drag, resize by handle and slider, fill, show whole, and undo'(browser) {
    const { page, db, done } = await open(browser)
    await page.getByTestId('wall-tile').nth(3).click()
    await page.getByTestId('wall-file').setInputFiles(await picture(page, 'wide.png', [RED, GREEN, BLUE], 4800, 1000))
    const canvas = page.getByTestId('tile-canvas')
    await canvas.waitFor()
    await until(async () => near(await dot(page, 640, 400), GREEN), 'the photo does not start in the middle')
    // Dragging left brings in the right end, and the photo cannot be lost off the side.
    await dragOn(page, [1200, 400], [100, 400])
    assert.ok(near(await dot(page, 640, 400), BLUE), 'dragging did not move the photo')
    for (let i = 0; i < 4; i++) await dragOn(page, [1200, 400], [50, 400])
    assert.ok(near(await dot(page, 10, 400), BLUE), 'the photo left the tile')
    await button(page, 'Fill the tile').click()
    assert.ok(near(await dot(page, 640, 400), GREEN))
    await button(page, 'Show whole photo').click()
    assert.ok(near(await dot(page, 100, 400), RED) && near(await dot(page, 1200, 400), BLUE) && near(await dot(page, 640, 60), [17, 19, 22]), 'the whole photo is not shown')
    // The handle is at the bottom right corner; pulling it to the middle makes the photo smaller.
    const h = await page.getByTestId('tile-handle').boundingBox()
    await page.mouse.move(h.x + 20, h.y + 20)
    await page.mouse.down()
    await page.mouse.move(h.x - 180, h.y - 40, { steps: 5 })
    await page.mouse.up()
    assert.ok(near(await dot(page, 30, 400), [17, 19, 22]) && near(await dot(page, 640, 400), GREEN), 'the handle did not resize')
    await button(page, 'Undo').click()
    assert.ok(near(await dot(page, 30, 400), RED), 'one undo did not take back the whole resize')
    await button(page, 'Redo').click()
    assert.ok(near(await dot(page, 30, 400), [17, 19, 22]))
    await page.getByRole('slider', { name: 'Photo size' }).fill('1')
    assert.ok(near(await dot(page, 5, 5), GREEN), 'the slider did not enlarge')
    await twice(page, 'Replace on website', 'Confirm replace')
    await says(page, 'Replaced on the website.')
    const { rows: [{ spot }] } = await db.query('select spot from gallery_photos')
    assert.equal(spot, 3)
    await done()
  },

  async 'text and brush: add, change, move, draw, undo, save, reopen and edit again'(browser) {
    const { page, context, db, done } = await open(browser)
    await page.getByTestId('wall-tile').first().click()
    await button(page, 'Start blank').click()
    await page.getByRole('group', { name: 'Background' }).getByRole('button', { name: 'Red' }).click()
    assert.ok(near(await dot(page, 5, 5), [229, 72, 77]))
    await button(page, 'Add text').click()
    await page.waitForFunction(() => document.activeElement?.id === 'tile-text')
    await page.keyboard.type('HACK')
    await page.getByRole('slider', { name: 'Text size' }).fill('0.9')
    await button(page, 'Poster').click()
    const white = () => ink(page, [255, 255, 255])
    const first = await white()
    assert.ok(first.n > 20000 && Math.abs(first.x - 640) < 40, 'the text is not in the middle')
    await dragOn(page, [640, 400], [640, 180])
    assert.ok(Math.abs(first.y - (await white()).y - 220) < 15, 'the text did not move with the mouse')
    await page.getByTestId('tile-canvas').focus()
    await page.keyboard.press('ArrowDown')
    await button(page, 'Brush').click()
    await page.getByRole('group', { name: 'Brush colour' }).getByRole('button', { name: 'Black' }).click()
    await dragOn(page, [200, 650], [1000, 650])
    await dragOn(page, [200, 720], [1000, 720])
    assert.ok(near(await dot(page, 600, 650), [0, 0, 0]) && near(await dot(page, 600, 720), [0, 0, 0]), 'the brush drew nothing')
    await button(page, 'Undo').click()
    assert.ok(near(await dot(page, 600, 650), [0, 0, 0]) && near(await dot(page, 600, 720), [229, 72, 77]), 'undo did not take back one line')
    await twice(page, 'Replace on website', 'Confirm replace')
    await says(page, 'Replaced on the website.')
    const { rows: [{ design }] } = await db.query('select design from gallery_photos')
    assert.deepEqual([design.texts.length, design.texts[0].text, design.strokes.length], [1, 'HACK', 1])

    await button(page, 'Edit this tile').click()
    await until(async () => near(await dot(page, 600, 650), [0, 0, 0]), 'the drawing did not come back')
    const kept = await white()
    await page.getByTestId('tile-canvas').click({ position: await spot(page, kept.x, kept.y) })
    assert.equal(await page.getByLabel('Text', { exact: true }).last().inputValue(), 'HACK')
    await page.locator('#tile-text').fill('A')
    assert.ok((await white()).n < kept.n / 2, 'the old text is still there')
    await page.getByRole('group', { name: 'Text colour' }).getByRole('button', { name: 'White' }).click()
    await twice(page, 'Replace on website', 'Confirm replace')
    await says(page, 'Replaced on the website.')
    const site = await openWall(context, 62)
    await until(async () => (await share(site, [229, 72, 77], { x: 500, y: 300, width: 280, height: 150 })) > 0.5, 'the tile is not on the wall')
    await done()
  },

  async 'text on a photo already on the wall, and nothing is lost by mistake'(browser) {
    const { page, net, db, done } = await open(browser)
    await page.getByTestId('wall-tile').nth(5).click()
    net.block = /-full$/
    await button(page, 'Edit this tile').click()
    await page.getByRole('alert').getByText(/Could not open this tile/).waitFor()
    net.block = null
    await button(page, 'Edit this tile').click()
    await button(page, 'Add text').click()
    await page.locator('#tile-text').fill('Day one')
    await button(page, 'Add photos').click()
    await page.getByTestId('tab-leave-prompt').getByText('Lose this tile?').waitFor()
    await page.getByTestId('tab-leave-cancel').click()
    net.down = true
    await twice(page, 'Replace on website', 'Confirm replace')
    await page.getByRole('alert').getByText(/Could not reach the server/).waitFor()
    assert.equal(await page.locator('#tile-text').inputValue(), 'Day one')
    net.down = false
    await button(page, 'Cancel').click()
    await button(page, 'Lose changes?').waitFor()
    await twice(page, 'Replace on website', 'Confirm replace')
    await says(page, 'Replaced on the website.')
    const { rows: [row] } = await db.query('select design, octet_length(source) as size from gallery_photos')
    assert.ok(row.size > 10000 && row.design.photo && row.design.texts[0].text === 'Day one')
    await done()
  },

  async 'new tiles: edit one before adding, and make one from blank'(browser) {
    const { page, db, done } = await open(browser, { option: 'Photo upload' })
    await page.getByTestId('wall-file').setInputFiles([await picture(page, 'a.png', [RED]), await picture(page, 'b.png', [BLUE])])
    await button(page, 'Edit b.png').click()
    await button(page, 'Add text').click()
    await button(page, 'Done').click()
    await button(page, 'Start blank').click()
    await page.getByTestId('tile-photo').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('no') })
    await page.getByRole('alert').getByText(/could not be read/).waitFor()
    await page.getByTestId('tile-photo').setInputFiles(await picture(page, 'c.png', [GREEN]))
    await until(async () => near(await dot(page, 640, 400), GREEN), 'the photo was not added')
    await button(page, 'Done').click()
    assert.equal(await page.getByTestId('wall-chosen').count(), 3)
    await twice(page, 'Add 3 photos to website', 'Confirm add')
    await tileCount(page, 65)
    const { rows } = await db.query('select design from gallery_photos order by created_at')
    assert.deepEqual(rows.map((r) => r.design.texts.length), [0, 1, 0])
    await done()
  },

  async 'touch: draw and drag with a finger'(browser) {
    const { page, done } = await open(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    await page.getByTestId('wall-tile').first().click()
    await button(page, 'Start blank').click()
    await button(page, 'Brush').click()
    await page.getByTestId('tile-canvas').scrollIntoViewIfNeeded()
    const b = await page.getByTestId('tile-canvas').boundingBox()
    const touch = await page.context().newCDPSession(page)
    const go = (type, ...points) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y]) => ({ x: b.x + x * b.width, y: b.y + y * b.height })) })
    await go('touchStart', [0.2, 0.2])
    for (let i = 1; i <= 10; i++) await go('touchMove', [0.2, 0.2 + i * 0.06])
    await go('touchEnd')
    assert.ok(near(await dot(page, 256, 450), [255, 153, 0]), 'the finger drew nothing')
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
      await button(page, 'Add text').click()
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

  async 'unsaved tile guard on tabs/sidebar and drag-and-drop photo upload'(browser) {
    const { page, done } = await open(browser, { option: 'Photo upload' })
    const img = await picture(page, 'dragged.png', [RED, GREEN])
    await page.evaluate(async ([name, b64]) => {
      const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
      const file = new File([bin], name, { type: 'image/png' })
      const dt = new DataTransfer()
      dt.items.add(file)
      const zone = document.querySelector('.wall-dropzone')
      zone.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }))
      zone.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }))
    }, [img.name, img.buffer.toString('base64')])
    await page.getByTestId('wall-chosen').first().waitFor()

    await button(page, 'Start blank').click()
    await page.getByTestId('tile-canvas').waitFor()
    await page.getByRole('navigation', { name: 'Gallery' }).getByRole('button', { name: 'Photo wall' }).click()
    await page.getByTestId('tab-leave-prompt').getByText('Lose this tile?').waitFor()
    await page.getByTestId('tab-leave-cancel').click()
    await page.getByTestId('tile-canvas').waitFor()
    await page.getByTestId('rail-home').click()
    await page.getByTestId('leave-prompt').getByText('Lose this tile?').waitFor()
    await page.getByTestId('leave-confirm').click()
    await page.getByTestId('home').waitFor()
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
