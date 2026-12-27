// A practice database for tests and `npm run demo`: a real Postgres (PGlite) with our schema and a made-up copy of the
// club's `users` table. Nothing here touches the real databases.
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { istParts } from './traffic.mjs'

export const SCHEMA = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')
export const PRACTICE_LOGINS = { admin: 'admin@example.com', editorial: 'editor@example.com', member: 'member@example.com' }

const USERS = `
  create table if not exists public.users (
    id serial primary key, first_name varchar(100) not null, last_name varchar(100) default '',
    email varchar(255) unique not null, phone varchar(50), password_hash varchar(255),
    role varchar(20) not null default 'member' check (role in ('admin', 'member')), reg_no varchar(64), domain varchar(100),
    is_active boolean not null default true, deleted_at timestamptz, google_id varchar(255), created_at timestamptz default now()
  );
  insert into public.users (first_name, last_name, email, role, reg_no, domain, is_active, password_hash) values
    ('Demo', 'Admin', 'Admin@example.com', 'admin', '26BCE0001', 'Web', true, 'never-send-this'),
    ('Demo', 'Editor', 'editor@example.com', 'member', '26BCE0002', 'Editorial', true, null),
    ('Demo', 'Member', 'member@example.com', 'member', null, 'Design', true, null),
    ('Former', 'Admin', 'former@example.com', 'admin', '25BCE0004', 'Web', false, null)
  on conflict do nothing;`

// Deterministic 180-day practice traffic so `npm run demo` shows realistic numbers without touching real DBs.
export async function seedPracticeTraffic(db) {
  const { rows: existing } = await db.query('select count(distinct hour)::int as h, count(*) filter (where page = $1)::int as old_slug from site_traffic', ['journal/zero-to-deploy'])
  const hasRealistic = existing[0] && existing[0].h >= 20 && existing[0].old_slug === 0
  if (hasRealistic) return

  await db.query('delete from site_traffic')

  const today = istParts().day
  const [y, m, d] = today.split('-').map(Number)
  // Instagram and Direct clearly ahead, with a natural long tail
  const sourcePool = [
    'instagram', 'instagram', 'instagram', 'instagram', 'instagram',
    'direct', 'direct', 'direct', 'direct',
    'google', 'google',
    'whatsapp', 'whatsapp',
    'linkedin',
    'github',
    'other',
  ]
  // Hourly distribution: quiet nights (0-6), steady daytime (9-17), busy evenings (19-22, peak 20-21)
  const hourProfile = [
    1, 1, 0, 0, 0, 1, 1, 2,
    4, 6, 7, 8, 7, 7, 8, 8,
    9, 10, 12, 16, 20, 18, 12, 5,
  ]
  const blogs = [
    'journal/loudest-after-midnight',
    'journal/ask-the-embarrassing-question',
    'journal/hands-up-laptops-open',
    'journal/one-to-do-app-three-ways',
    'journal/in-defence-of-the-cold-start',
  ]
  const eventSpikes = new Set([9, 10, 11, 38, 39, 82, 83])
  const rows = []

  for (let offset = 179; offset >= 0; offset--) {
    const dt = new Date(Date.UTC(y, m - 1, d - offset))
    const dayStr = dt.toISOString().slice(0, 10)
    const dow = dt.getUTCDay()
    const base = dow === 0 || dow === 6 ? 19 : 31
    const wave = Math.round(Math.sin(offset * 0.35) * 6 + Math.cos(offset * 0.14) * 5)
    const spike = eventSpikes.has(offset) ? 28 + (offset % 9) : 0
    const dayVisits = Math.max(10, base + wave + spike)

    for (let h = 0; h < 24; h++) {
      const weight = hourProfile[h]
      if (weight === 0 && offset % 4 !== 0) continue
      const hVisits = Math.max(weight === 0 ? 1 : 0, Math.round((dayVisits * weight) / 140))
      if (hVisits === 0) continue
      const src = sourcePool[(offset * 7 + h * 3) % sourcePool.length]
      const isPhone = h >= 18 || h <= 7 || (h + offset) % 2 === 0
      const pVisits = isPhone ? Math.ceil(hVisits * 0.6) : Math.floor(hVisits * 0.45)
      const dVisits = hVisits - pVisits
      if (pVisits > 0) rows.push([dayStr, h, 'home', src, 'phone', pVisits, pVisits + (h >= 19 ? 2 : 1)])
      if (dVisits > 0) rows.push([dayStr, h, 'home', src, 'desktop', dVisits, dVisits + 1])
    }

    const srcMain = sourcePool[offset % sourcePool.length]
    const srcAlt = sourcePool[(offset + 5) % sourcePool.length]
    rows.push([dayStr, 20, 'journal', srcMain, 'phone', 0, 8 + (offset % 5) + (spike ? 10 : 0)])
    rows.push([dayStr, 21, 'gallery', srcAlt, 'phone', 0, 6 + (offset % 4) + (spike ? 8 : 0)])
    rows.push([dayStr, 15, 'team', srcMain, 'desktop', 0, 4 + (offset % 3)])

    // Ranked blog reads so top blogs have clear separation
    blogs.forEach((b, idx) => {
      const reads = Math.max(1, 5 - idx + ((offset + idx) % 3) + (spike && idx < 2 ? 6 : 0))
      rows.push([dayStr, 20 + (idx % 2), b, idx % 2 === 0 ? 'instagram' : 'direct', idx % 2 === 0 ? 'phone' : 'desktop', 0, reads])
    })
  }

  await db.query(
    `insert into site_traffic (day, hour, page, source, device, visits, views)
     select * from json_populate_recordset(null::site_traffic, $1::json)
     on conflict do nothing`,
    [
      JSON.stringify(
        rows.map(([day, hour, page, source, device, visits, views]) => ({
          day,
          hour,
          page,
          source,
          device,
          visits,
          views,
        }))
      ),
    ]
  )
}

export async function createPracticeDb(dataDir, copyOf) {
  const db = new PGlite({ dataDir, loadDataDir: copyOf })
  await db.exec(USERS)
  await db.exec(SCHEMA)
  if (!copyOf) {
    await db.query(`insert into studio_editors (email, added_by) values ('editor@example.com', 'practice') on conflict do nothing`)
  }
  if (process.env.STUDIO_PRACTICE === '1') {
    await seedPracticeTraffic(db)
  }
  return db
}
