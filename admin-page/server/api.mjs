// Everything the admin page may ask the server for. The browser never talks to a database itself: each request is
// checked here first, and the person's role is looked up again every time, so removing someone works at once.
import { createHmac, timingSafeEqual } from 'node:crypto'
import { createBlogs } from './blogs.mjs'
import { createEvents } from './events.mjs'
import { createGallery } from './gallery.mjs'

const ADMINS = ['admin']
const COOKIE = 'studio_session'
const HOURS = 12
const MAX_BODY = 8_000_000
const time = (column) => `to_json(${column}) #>> '{}' as ${column}` // keeps every digit, unlike a JavaScript date
const QUESTION_FIELDS = ['topic', 'difficulty', 'text', 'options', 'answer', 'marks']
const QUIZ_FIELDS = ['title', 'type', 'minutes', 'rules', 'questions', 'status']
const QUESTION = `id, ${QUESTION_FIELDS}`
const QUIZ = `id, ${QUIZ_FIELDS}, ${time('updated_at')}`

class Refusal extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
const CHANGED = 'Someone else changed or deleted this. Reload the list and try again.'
const NO_ACCESS = 'This account does not have access to the Studio. Ask a club admin.'

function explain(error) {
  if (error instanceof Refusal) return error
  if (error.code === '23505') return new Refusal(409, 'This question is already in the bank.')
  if (/published quiz cannot be changed/.test(error.message)) return new Refusal(409, 'This quiz is already published, so it cannot be changed.')
  if (['23514', '23502', '22P02', '22023', '22003'].includes(error.code)) return new Refusal(400, 'Some of the details are not valid. Check them and try again.')
  console.error('[studio]', error.code ?? '', error.message)
  if (error.code === '42P01') return new Refusal(500, 'A database table is missing. Check the setup steps.')
  if (error.code === '42501') return new Refusal(500, 'The database refused this. Check the database permissions.')
  if (!error.code || /^(08|28|53|57)|^E[A-Z]/.test(error.code)) return new Refusal(503, 'Could not reach the database. Check your connection and try again.')
  return new Refusal(500, 'Something went wrong. Please try again.')
}

// members: the club's database (only ever read). studio: our own database. Both need query(sql, params) -> { rows }.
// verifyGoogle(credential) returns { email } or throws. practiceLogins exists only in `npm run demo` and tests.
export function createApi({ members, studio, verifyGoogle, googleClientId, secret, secure = false, practiceLogins = null }) {
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters.')

  const sign = (text) => createHmac('sha256', secret).update(text).digest('base64url')
  const makeToken = (email) => {
    const text = Buffer.from(JSON.stringify({ email, until: Date.now() + HOURS * 3600_000 })).toString('base64url')
    return `${text}.${sign(text)}`
  }
  function readToken(header = '') {
    const value = header.split(/;\s*/).find((c) => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1)
    const [text, mark] = (value ?? '').split('.')
    if (!text || !mark) return null
    const expected = Buffer.from(sign(text))
    const given = Buffer.from(mark)
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
    const { email, until } = JSON.parse(Buffer.from(text, 'base64url').toString())
    return until > Date.now() ? email : null
  }
  const cookie = (value, seconds) =>
    `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}${secure ? '; Secure' : ''}`

  // Admins come from the club's list; editorial comes from ours; anyone else has no access.
  async function findPerson(email) {
    const { rows } = await members.query(
      `select first_name, last_name, role, is_active, deleted_at from users where lower(email) = $1 order by id limit 1`,
      [email]
    )
    const user = rows[0]
    if (!user || !user.is_active || user.deleted_at) return null
    const name = [user.first_name, user.last_name].filter(Boolean).join(' ') || email
    if (user.role === 'admin') return { name, email, role: 'admin' }
    const editor = await studio.query('select 1 from studio_editors where email = $1', [email])
    return editor.rows.length ? { name, email, role: 'editorial' } : null
  }

  const one = ({ rows }) => {
    if (!rows.length) throw new Refusal(409, CHANGED)
    return rows[0]
  }
  const pick = (body, fields) => {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Refusal(400, 'Some of the details are not valid. Check them and try again.')
    return JSON.stringify(Object.fromEntries(fields.map((f) => [f, body[f]])))
  }
  const insert = (table, fields, rows, returning) =>
    studio.query(
      `insert into ${table} (${fields}) select ${fields} from json_populate_recordset(null::${table}, $1::json) returning ${returning}`,
      [`[${rows.map((r) => pick(r, fields))}]`]
    )
  const update = (table, fields, body, where, params, returning) =>
    studio.query(
      `update ${table} t set ${fields.map((f) => `${f} = r.${f}`)} from json_populate_record(null::${table}, $1::json) r
       where ${where} returning ${returning.replace(/^id/, 't.id')}`,
      [pick(body, fields), ...params]
    )

  const blogs = createBlogs(studio, Refusal)
  const gallery = createGallery(studio, Refusal)
  const events = createEvents(studio, Refusal)

  // Numbers and one example of each job, for the dashboard and the cards. Editorial members get the blog only.
  async function summary({ person }) {
    const blogPart = async () => {
      const { blogs: all } = await blogs.routes['GET /blogs'][1]()
      const latest = all.find((b) => b.live)
      const image = latest && (await blogs.routes['GET /blogs/*'][1]({ id: latest.slug })).content.image
      return { live: all.filter((b) => b.live).length, drafts: all.filter((b) => !b.live || b.changed).length, latest: latest ? { title: latest.title, image: image || null } : null }
    }
    if (person.role !== 'admin') return { blog: await blogPart() }
    const [blog, wall, book, counts, sample] = await Promise.all([
      blogPart(),
      gallery.routes['GET /gallery'][1](),
      events.routes['GET /events'][1](),
      studio.query(`select (select count(*)::int from questions) as questions,
        (select count(*)::int from quizzes where status = 'draft') as drafts, (select count(*)::int from quizzes where status = 'published') as published`),
      studio.query('select text, options from questions order by created_at desc, id limit 1'),
    ])
    const last = book.events.at(-1)
    // Changed and added photos first.
    const tiles = [...wall.tiles.filter((t) => t.kind !== 'original').reverse(), ...wall.tiles.filter((t) => t.kind === 'original')]
    return {
      blog,
      quiz: { ...counts.rows[0], sample: sample.rows[0] ?? null },
      gallery: { photos: wall.tiles.length, tiles: tiles.slice(0, 4).map((t) => t.id) },
      event: { count: book.events.length, last: last ? { title: last.title, day: last.day, series: last.series, accent: last.accent } : null },
    }
  }

  // 'METHOD /path' -> which roles may use it, and what it does (`true`: it answers with a file, not JSON). A trailing /* passes the last part of the address as `id`.
  const routes = {
    'GET /summary': [['admin', 'editorial'], summary],
    'GET /questions': [ADMINS, async () => (await studio.query(`select ${QUESTION} from questions order by created_at, id`)).rows],
    'POST /questions': [ADMINS, async ({ body }) => {
      if (!Array.isArray(body) || !body.length) throw new Refusal(400, 'There are no questions to add.')
      return (await insert('questions', QUESTION_FIELDS, body, QUESTION)).rows
    }],
    'PATCH /questions/*': [ADMINS, async ({ body, id }) =>
      one(await update('questions', QUESTION_FIELDS, body, 't.id = $2', [id], QUESTION_FIELDS.reduce((s, f) => `${s}, t.${f}`, 'id')))],
    'DELETE /questions/*': [ADMINS, async ({ id }) => one(await studio.query('delete from questions where id = $1 returning id', [id]))],

    'GET /quizzes': [ADMINS, async () => (await studio.query(`select ${QUIZ} from quizzes q order by q.updated_at desc`)).rows],
    'POST /quizzes': [ADMINS, async ({ body }) => one(await insert('quizzes', QUIZ_FIELDS, [body], QUIZ))],
    // `version` is the updated_at the admin last saw, so two people cannot silently overwrite each other.
    'PATCH /quizzes/*': [ADMINS, async ({ body, id, query }) =>
      one(await update('quizzes', QUIZ_FIELDS, body, 't.id = $2 and t.updated_at = $3::timestamptz', [id, query.get('version')],
        QUIZ_FIELDS.reduce((s, f) => `${s}, t.${f}`, 'id') + `, to_json(t.updated_at) #>> '{}' as updated_at`))],
    'DELETE /quizzes/*': [ADMINS, async ({ id, query }) =>
      one(await studio.query('delete from quizzes where id = $1 and updated_at = $2::timestamptz returning id', [id, query.get('version')]))],

    'GET /members': [ADMINS, async () => {
      const [people, editors] = await Promise.all([
        members.query(`select id, first_name, last_name, email, reg_no, domain, role, is_active, deleted_at, ${time('created_at')} from users order by first_name, last_name, id`),
        studio.query('select email from studio_editors'),
      ])
      const editorial = new Set(editors.rows.map((e) => e.email))
      return people.rows.map((u) => {
        const email = u.email.toLowerCase()
        return {
          id: u.id,
          name: [u.first_name, u.last_name].filter(Boolean).join(' '),
          email,
          regNo: u.reg_no ?? '',
          domain: (u.domain ?? '').trim(),
          role: u.role === 'admin' ? 'admin' : editorial.has(email) ? 'editorial' : 'member',
          active: Boolean(u.is_active && !u.deleted_at),
          joined: u.created_at,
        }
      })
    }],
    'PUT /members/*': [ADMINS, async ({ body, id, person }) => {
      if (!['member', 'editorial'].includes(body?.role)) throw new Refusal(400, 'Choose Member or Editorial.')
      if (!/^\d{1,9}$/.test(id)) throw new Refusal(404, 'This member was not found.')
      const { rows: [user] } = await members.query('select lower(email) as email, role, is_active, deleted_at from users where id = $1', [id])
      if (!user) throw new Refusal(404, 'This member was not found.')
      if (user.role === 'admin') throw new Refusal(409, 'This person is an admin on the club site, so their role is changed there.')
      if (body.role === 'member') await studio.query('delete from studio_editors where email = $1', [user.email])
      else {
        if (!user.is_active || user.deleted_at) throw new Refusal(409, 'This member is inactive.')
        await studio.query('insert into studio_editors (email, added_by) values ($1, $2) on conflict do nothing', [user.email, person.email])
      }
      return { role: body.role }
    }],
    ...blogs.routes,
    ...gallery.routes,
    ...events.routes,
  }

  async function logIn(body) {
    let email
    if (practiceLogins) email = practiceLogins[body?.practice]
    else {
      try {
        ;({ email } = await verifyGoogle(body?.credential))
      } catch (error) {
        console.error('[studio] Google login refused:', error.message)
        throw new Refusal(401, 'Google could not confirm this login. Please try again.')
      }
    }
    if (!email) throw new Refusal(401, 'Google could not confirm this login. Please try again.')
    email = email.trim().toLowerCase()
    const person = await findPerson(email)
    if (!person) throw new Refusal(403, NO_ACCESS)
    return { status: 200, body: { person }, cookie: cookie(makeToken(email), HOURS * 3600) }
  }

  async function answer({ method, url, headers, body: text }) {
    const { pathname, searchParams } = new URL(url, 'http://studio')
    const open = { '/journal-live/': blogs, '/gallery-live/': gallery, '/events-live/': events }[/^\/[a-z-]+\//.exec(pathname)?.[0]]
    if (open) {
      if (method !== 'GET') throw new Refusal(404, 'Not found.')
      return open.publicAnswer(pathname)
    }
    const path = pathname.replace(/^\/api/, '')
    let body
    if (method !== 'GET') {
      // Another website cannot make a logged-in admin's browser send changes.
      let from = null
      try { from = new URL(headers.origin).host } catch {}
      if (!from || from !== headers.host) throw new Refusal(403, 'This request did not come from the Studio page.')
      try { body = text ? JSON.parse(text) : undefined } catch { throw new Refusal(400, 'This request could not be read.') }
    }
    if (method === 'POST' && path === '/login') return logIn(body)
    if (method === 'POST' && path === '/logout') return { status: 200, body: {}, cookie: cookie('', 0) }

    const email = readToken(headers.cookie)
    const person = email ? await findPerson(email) : null
    if (method === 'GET' && path === '/session')
      return { status: 200, body: { person, googleClientId: googleClientId ?? null, practice: practiceLogins ? Object.keys(practiceLogins) : null } }

    const [, base, id] = /^(\/[a-z]+)(?:\/([^/]+))?$/.exec(path) ?? []
    const route = routes[`${method} ${base}${id ? '/*' : ''}`]
    if (!person) throw new Refusal(401, 'Your login has ended or lost access. Log out and in again.')
    if (!route) throw new Refusal(404, 'Not found.')
    if (!route[0].includes(person.role)) throw new Refusal(403, 'Your role does not allow this.')
    const result = await route[1]({ body, id, query: searchParams, person })
    return route[2] ? result : { status: 200, body: result }
  }

  // Answers one request given as plain values, and never throws.
  async function handle(request) {
    try {
      return await answer(request)
    } catch (error) {
      const { status, message } = explain(error)
      return { status, body: { error: message } }
    }
  }

  // The same thing for a Node or Vite server.
  async function middleware(req, res) {
    const chunks = []
    let size = 0
    let reply
    try {
      for await (const chunk of req) {
        size += chunk.length
        if (size <= MAX_BODY) chunks.push(chunk)
      }
    } catch {
      return
    }
    if (size > MAX_BODY) reply = { status: 413, body: { error: 'This is too large to save at once.' } }
    else reply = await handle({ method: req.method, url: req.originalUrl ?? req.url, headers: req.headers, body: Buffer.concat(chunks).toString() })
    res.statusCode = reply.status
    res.setHeader('content-type', reply.type ?? 'application/json')
    res.setHeader('x-content-type-options', 'nosniff')
    // Only the public website files and pictures may be kept by browsers.
    res.setHeader('cache-control', reply.keep ? `${req.url.startsWith('/api/') ? 'private' : 'public'}, max-age=${reply.keep}` : 'no-store')
    if (reply.cookie) res.setHeader('set-cookie', reply.cookie)
    res.end(reply.bytes ?? JSON.stringify(reply.body))
  }

  return { handle, middleware }
}
