// Blogs: what the editor may do, and what the main website may read.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { findProblems, isUpload, readingMinutes, slugOf, tidyBlog } from '../src/blog/content.js'

const SITE = new URL('../../main-website/public/', import.meta.url)
const EDITORS = ['admin', 'editorial']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const VERSION = `to_json(updated_at) #>> '{}' as version`

// The topics, pictures and stories that are part of the website's own files.
function readSite() {
  const json = (path) => JSON.parse(readFileSync(new URL('journal-data/' + path, SITE), 'utf8'))
  if (!existsSync(new URL('journal-data/index.json', SITE))) return { topics: [], media: {}, stories: new Map() }
  const { topics, media } = json('index.json')
  const files = readdirSync(new URL('journal-data/stories/', SITE)).filter((f) => f.endsWith('.json'))
  return { topics, media, stories: new Map(files.map((f) => [f.slice(0, -5), json('stories/' + f)])) }
}

export function createBlogs(studio, Refusal) {
  const site = readSite()
  const CHANGED = 'Someone else changed or deleted this. Reload the list and try again.'

  const find = async (slug) => (await studio.query(`select slug, draft, live, ${VERSION} from blogs where slug = $1`, [slug])).rows[0]
  const present = (row) => ({
    slug: row.slug,
    content: row.draft,
    live: Boolean(row.live),
    changed: Boolean(row.live) && JSON.stringify(row.live) !== JSON.stringify(row.draft),
    original: site.stories.has(row.slug),
    version: row.version,
  })
  const get = async (slug) => {
    const row = await find(slug)
    if (row) return present(row)
    const story = site.stories.get(slug)
    if (!story) throw new Refusal(404, 'This blog was not found.')
    return { slug, content: tidyBlog(story), live: true, changed: false, original: true, version: null }
  }

  async function check(body) {
    const publishing = body?.action === 'publish'
    const content = tidyBlog(body?.content)
    const [problem] = Object.values(findProblems(content, site.topics, publishing))
    if (problem) throw new Refusal(400, problem)
    const used = [content.image, ...content.body.map((b) => b.media)].filter(Boolean)
    const uploads = [...new Set(used.filter(isUpload))]
    if (used.some((id) => !isUpload(id) && !Object.hasOwn(site.media, id))) throw new Refusal(400, 'One of the pictures was not found. Choose it again.')
    if (uploads.length) {
      const { rows } = await studio.query('select id from blog_media where id::text in (select jsonb_array_elements_text($1::jsonb))', [JSON.stringify(uploads)])
      if (rows.length !== uploads.length) throw new Refusal(400, 'One of the pictures was not found. Choose it again.')
    }
    return { publishing, content: JSON.stringify(content), title: content.title }
  }

  const TODAY = `(now() at time zone 'Asia/Kolkata')::date`
  async function create({ body, person }) {
    const { publishing, content, title } = await check(body)
    const story = site.stories.get(body.slug)
    // Editing a built-in story keeps its address and date. A new blog gets a free address made from its title.
    if (body.slug && !story) throw new Refusal(404, 'This blog was not found.')
    for (let n = 1; n <= 50; n++) {
      const slug = body.slug ?? slugOf(title) + (n > 1 ? '-' + n : '')
      if (!body.slug && site.stories.has(slug)) continue
      const { rows } = await studio.query(
        `insert into blogs (slug, draft, live, published_on, updated_by)
         values ($1, $2::jsonb, case when $3 then $2::jsonb end, coalesce($4::date, case when $3 then ${TODAY} end), $5)
         on conflict (slug) do nothing returning slug, draft, live, ${VERSION}`,
        [slug, content, publishing, story?.date ?? null, person.email]
      )
      if (rows.length) return present(rows[0])
      if (body.slug) throw new Refusal(409, CHANGED)
    }
    throw new Refusal(409, 'Many blogs have this title. Choose a different one.')
  }

  async function change({ id: slug, body, query, person }) {
    const hide = body?.action === 'unpublish'
    const { publishing, content } = hide ? { publishing: false, content: null } : await check(body)
    const { rows } = await studio.query(
      `update blogs set draft = coalesce($1::jsonb, draft),
         live = case when $2 then $1::jsonb when $3 then null else live end,
         published_on = coalesce(published_on, case when $2 then ${TODAY} end), updated_by = $4
       where slug = $5 and updated_at = $6::timestamptz returning slug, draft, live, ${VERSION}`,
      [content, publishing, hide, person.email, slug, query.get('version')]
    )
    if (!rows.length) throw new Refusal(409, CHANGED)
    return present(rows[0])
  }

  async function addPicture({ body, person }) {
    const bytes = [body?.data, body?.small].map((d) => Buffer.from(String(d ?? ''), 'base64'))
    // Looks at the file itself, not at what it claims to be.
    const kind = (b) =>
      b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' ? 'image/webp'
        : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'image/jpeg' : null
    const type = kind(bytes[0])
    if (!type || kind(bytes[1]) !== type) throw new Refusal(400, 'This picture could not be read. Try a JPG or PNG.')
    const { rows } = await studio.query(
      `insert into blog_media (type, data, small, width, height, added_by)
       values ($1, decode($2, 'base64'), decode($3, 'base64'), $4, $5, $6) returning id`,
      [type, ...bytes.map((b) => b.toString('base64')), body.width, body.height, person.email]
    )
    return rows[0]
  }

  async function picture(id, small) {
    if (UUID.test(id)) {
      const { rows } = await studio.query(`select type, encode(${small ? 'small' : 'data'}, 'base64') as data from blog_media where id = $1`, [id])
      if (rows[0]) return { status: 200, type: rows[0].type, bytes: Buffer.from(rows[0].data, 'base64'), keep: 31536000 }
    }
    throw new Refusal(404, 'Not found.')
  }

  const routes = {
    'GET /blogs': [EDITORS, async () => {
      const { rows } = await studio.query(
        `select slug, draft ->> 'title' as title, draft ->> 'author' as author, live is not null as live,
           live is not null and live <> draft as changed, to_json(updated_at) #>> '{}' as updated from blogs order by updated_at desc`
      )
      const ours = new Set(rows.map((r) => r.slug))
      const built = [...site.stories.values()].filter((s) => !ours.has(s.slug)).sort((a, b) => b.date.localeCompare(a.date))
      return {
        topics: site.topics,
        blogs: [...rows.map((r) => ({ ...r, original: site.stories.has(r.slug) })),
          ...built.map((s) => ({ slug: s.slug, title: s.title, author: s.author, live: true, changed: false, original: true, updated: null, date: s.date }))],
      }
    }],
    'GET /blogs/*': [EDITORS, ({ id }) => get(id)],
    'POST /blogs': [EDITORS, create],
    'PATCH /blogs/*': [EDITORS, change],
    'DELETE /blogs/*': [EDITORS, async ({ id, query }) => {
      const { rows } = await studio.query('delete from blogs where slug = $1 and updated_at = $2::timestamptz returning slug', [id, query.get('version')])
      if (!rows.length) throw new Refusal(409, CHANGED)
      return rows[0]
    }],
    'POST /media': [EDITORS, addPicture],
    // The editor shows built-in pictures too, straight from the website's files.
    'GET /media/*': [EDITORS, async ({ id }) => {
      const src = Object.hasOwn(site.media, id) && /^\/journal-data\/media\/[\w-]+\.webp$/.test(site.media[id].src) && site.media[id].src
      if (src) return { status: 200, type: 'image/webp', bytes: readFileSync(new URL('.' + src, SITE)), keep: 3600 }
      return picture(id, true)
    }, true],
  }

  // Everything under /journal-live is public and holds published blogs only, in the shapes the Journal expects.
  async function publicAnswer(path) {
    const [, folder, name] = /^\/journal-live\/(?:(stories|media)\/)?([\w.-]+)$/.exec(path) ?? []
    if (folder === 'media') return picture(name.replace(/-s$/, ''), name.endsWith('-s'))
    if (!folder && name === 'index.json') {
      const { rows } = await studio.query(`select slug, live, published_on::text as date from blogs where live is not null order by published_on desc, created_at desc`)
      const media = {}
      for (const { live } of rows)
        for (const [id, alt] of [[live.image, live.imageAlt], ...live.body.map((b) => [b.media, b.alt])])
          if (id && isUpload(id)) media[id] = { src: `/journal-live/media/${id}`, small: `/journal-live/media/${id}-s`, alt }
      if (rows.length) {
        const sizes = await studio.query('select id, width, height from blog_media where id::text in (select jsonb_array_elements_text($1::jsonb))', [JSON.stringify(Object.keys(media))])
        for (const { id, width, height } of sizes.rows) Object.assign(media[id], { width, height })
      }
      const stories = rows.map(({ slug, date, live: { body, imageAlt, ...head } }) => ({ slug, ...head, date, minutes: readingMinutes(body) }))
      return { status: 200, body: { stories, media }, keep: 60 }
    }
    if (folder === 'stories' && name.endsWith('.json')) {
      const { rows: [row] } = await studio.query('select slug, live, published_on::text as date from blogs where slug = $1 and live is not null', [name.slice(0, -5)])
      if (row) return { status: 200, body: { slug: row.slug, ...row.live, date: row.date, minutes: readingMinutes(row.live.body) }, keep: 60 }
    }
    throw new Refusal(404, 'Not found.')
  }

  return { routes, publicAnswer }
}
