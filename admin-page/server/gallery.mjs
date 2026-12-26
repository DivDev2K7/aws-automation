// The photo wall: replace the picture on a tile, or add a picture as a new tile. Changes show on the website at once.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { tidyDesign } from '../src/gallery/design.js'
import { UUID, kind, readPicture, sendPicture } from './pictures.mjs'

const PHOTOS = new URL('../../main-website/src/assets/gallery/full/', import.meta.url)
const ADMINS = ['admin']
// The wall has 132 tiles from eye level up, so up to that many photos each get a tile of its own.
export const MOST_PHOTOS = 132

export function createGallery(studio, Refusal) {
  // Built-in photos are known by their file name, '00' to '61'; uploads by their database id.
  const builtIn = existsSync(PHOTOS) ? readdirSync(PHOTOS).filter((f) => /^\d+\.webp$/.test(f)).sort().map((f) => f.slice(0, -5)) : []
  const room = MOST_PHOTOS - builtIn.length

  const changes = async () => {
    const { rows } = await studio.query('select id, spot from gallery_photos order by created_at, id')
    return {
      replaced: Object.fromEntries(rows.filter((r) => r.spot !== null && r.spot < builtIn.length).map((r) => [r.spot, r.id])),
      added: rows.filter((r) => r.spot === null).map((r) => r.id),
    }
  }
  const wall = async () => {
    const { replaced, added } = await changes()
    return {
      room: Math.max(0, room - added.length),
      tiles: [...builtIn.map((id, i) => (replaced[i] ? { id: replaced[i], kind: 'replaced' } : { id, kind: 'original' })), ...added.map((id) => ({ id, kind: 'added' }))],
    }
  }
  // The finished tile, and what it was made from: [type, full, small, design, photo].
  const picture = (body) => {
    const found = readPicture(body)
    const design = tidyDesign(body?.design)
    const source = Buffer.from(String(body?.source ?? ''), 'base64')
    if (!found || (design.photo && !kind(source))) throw new Refusal(400, 'This picture could not be read. Try a JPG or PNG.')
    return [...found, JSON.stringify(design), design.photo ? source.toString('base64') : null]
  }
  const gone = () => new Refusal(409, 'Someone else changed this tile. Reload the wall and try again.')
  const COLUMNS = 'type, data, small, design, source, added_by'
  const VALUES = `$1, decode($2, 'base64'), decode($3, 'base64'), $4::jsonb, decode($5, 'base64'), $6`

  const routes = {
    'GET /gallery': [ADMINS, wall],
    // <id> is the small picture, <id>-full the whole tile, <id>-source its uncropped photo and <id>-design what is on it.
    'GET /gallery/*': [ADMINS, async ({ id: name }) => {
      const [, id, part] = /^(.*?)(?:-(full|source|design))?$/.exec(name)
      if (builtIn.includes(id) && part !== 'source' && part !== 'design') return { status: 200, type: 'image/webp', bytes: readFileSync(new URL(id + '.webp', PHOTOS)), keep: 3600 }
      if (part === 'design' && UUID.test(id)) {
        const { rows } = await studio.query('select design from gallery_photos where id = $1', [id])
        if (rows[0]) return { status: 200, body: { design: rows[0].design } }
      }
      const found = part !== 'design' && (await sendPicture(studio, 'gallery_photos', id, { full: 'data', source: 'source' }[part] ?? 'small'))
      if (!found) throw new Refusal(404, 'Not found.')
      return found
    }, true],
    'POST /gallery': [ADMINS, async ({ body, person }) => {
      const { rows } = await studio.query(
        `insert into gallery_photos (${COLUMNS}) select ${VALUES}
         where (select count(*) from gallery_photos where spot is null) < $7 returning id`,
        [...picture(body), person.email, room]
      )
      if (!rows.length) throw new Refusal(409, `The wall is full at ${MOST_PHOTOS} photos. Replace one instead.`)
      return rows[0]
    }],
    // Every upload gets a new id, so an out-of-date screen cannot overwrite a newer picture.
    'PUT /gallery/*': [ADMINS, async ({ id, body, person }) => {
      const files = picture(body)
      let rows = []
      if (builtIn.includes(id))
        ({ rows } = await studio.query(`insert into gallery_photos (${COLUMNS}, spot) values (${VALUES}, $7) on conflict (spot) do nothing returning id`, [...files, person.email, builtIn.indexOf(id)]))
      else if (UUID.test(id))
        ({ rows } = await studio.query(`update gallery_photos set id = gen_random_uuid(), type = $1, data = decode($2, 'base64'), small = decode($3, 'base64'), design = $4::jsonb, source = decode($5, 'base64'), added_by = $6 where id = $7 returning id`, [...files, person.email, id]))
      if (!rows.length) throw gone()
      return rows[0]
    }],
    // Takes an added photo off the wall, or brings back the built-in photo under a replaced one.
    'DELETE /gallery/*': [ADMINS, async ({ id }) => {
      const { rows } = UUID.test(id) ? await studio.query('delete from gallery_photos where id = $1 returning id', [id]) : { rows: [] }
      if (!rows.length) throw gone()
      return rows[0]
    }],
  }

  // Public: which pictures differ from the built-in wall, and the pictures themselves.
  async function publicAnswer(path) {
    const name = path.slice('/gallery-live/'.length)
    if (name === 'index.json') return { status: 200, body: await changes(), keep: 60 }
    const found = await sendPicture(studio, 'gallery_photos', name.replace(/-s$/, ''), name.endsWith('-s') ? 'small' : 'data')
    if (!found) throw new Refusal(404, 'Not found.')
    return found
  }
  return { routes, publicAnswer }
}
