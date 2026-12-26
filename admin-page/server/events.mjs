// The Events book: one ordered list, saved whole. Until someone changes it, the website shows its built-in events.
import { randomUUID } from 'node:crypto'
import { LIMITS, findProblems, fromSite, tidyEvent, toSite } from '../src/events/content.js'

const ADMINS = ['admin']
const VERSION = `to_json(updated_at) #>> '{}' as version`
const site = await import('../../main-website/src/events/events-data.js').catch(() => ({ events: [] }))
const ORIGINALS = site.events.map(fromSite)

export function createEvents(studio, Refusal) {
  const find = async () => (await studio.query(`select events, ${VERSION} from events_book`)).rows[0]
  const present = (row) => ({ events: row?.events ?? ORIGINALS, originals: ORIGINALS, version: row?.version ?? null })
  const pictures = async (events) => {
    const ids = events.map((e) => e.poster?.id).filter(Boolean)
    if (!ids.length) return new Map()
    const { rows } = await studio.query('select id, width, height from blog_media where id::text in (select jsonb_array_elements_text($1::jsonb))', [JSON.stringify(ids)])
    return new Map(rows.map((r) => [r.id, r]))
  }

  async function save({ body, query, person }) {
    if (!Array.isArray(body?.events) || !body.events.length) throw new Refusal(400, 'The book needs at least one event.')
    if (body.events.length > LIMITS.events) throw new Refusal(400, `The book has room for ${LIMITS.events} events. Remove one first.`)
    const used = new Set()
    const events = body.events.map(tidyEvent).map((e) => {
      const id = e.id && !used.has(e.id) ? e.id : randomUUID()
      used.add(id)
      return { ...e, id }
    })
    for (const e of events) {
      const [problem] = Object.values(findProblems(e))
      if (problem) throw new Refusal(400, events.length > 1 && e.title ? `${e.title}: ${problem}` : problem)
    }
    const found = await pictures(events)
    if (events.some((e) => e.poster && !found.has(e.poster.id))) throw new Refusal(400, 'The poster was not found. Choose it again.')
    // `version` is what this person last saw, so two people cannot silently overwrite each other.
    const seen = query.get('version')
    const { rows } = await studio.query(
      seen
        ? `update events_book set events = $1::jsonb, updated_by = $2 where updated_at = $3::timestamptz returning events, ${VERSION}`
        : `insert into events_book (events, updated_by) values ($1::jsonb, $2) on conflict do nothing returning events, ${VERSION}`,
      [JSON.stringify(events), person.email, ...(seen ? [seen] : [])]
    )
    if (!rows.length) throw new Refusal(409, 'Someone else changed the events. Reload the list and try again.')
    return present(rows[0])
  }

  const routes = {
    'GET /events': [ADMINS, async () => present(await find())],
    'PUT /events': [ADMINS, save],
  }

  // Public. `events` is null while nothing was changed.
  async function publicAnswer(path) {
    if (path !== '/events-live/index.json') throw new Refusal(404, 'Not found.')
    const row = await find()
    if (!row) return { status: 200, body: { events: null }, keep: 60 }
    const found = await pictures(row.events)
    return {
      status: 200,
      keep: 60,
      body: {
        events: row.events.map((e) => {
          const size = e.poster && found.get(e.poster.id)
          return { ...toSite(e), ...(size && { poster: { src: `/journal-live/media/${size.id}`, alt: e.poster.alt, width: size.width, height: size.height } }) }
        }),
      },
    }
  }
  return { routes, publicAnswer }
}
