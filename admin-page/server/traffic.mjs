// Private website traffic counter and dashboard analytics (India Standard Time, UTC+05:30).
import { existsSync, readFileSync, readdirSync } from 'node:fs'

const SITE = new URL('../../main-website/public/', import.meta.url)
const ADMINS = ['admin']
const SOURCES = [
  { id: 'direct', label: 'Direct' },
  { id: 'google', label: 'Google' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'github', label: 'GitHub' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'other', label: 'Other' },
]
const SOURCE_IDS = new Set(SOURCES.map((s) => s.id))
const DEVICES = new Set(['phone', 'desktop'])
const STATIC_PAGES = new Set(['home', 'team', 'gallery', 'journal'])
const ALLOWED_DAYS = new Set([7, 30, 90])

// Known limit: in-memory per-instance counter resets on restart and is shared across all visitors behind a proxy.
const MAX_HITS_PER_MINUTE = 600

function readBuiltInStories() {
  const indexUrl = new URL('journal-data/index.json', SITE)
  if (!existsSync(indexUrl)) return new Map()
  const storiesDir = new URL('journal-data/stories/', SITE)
  if (!existsSync(storiesDir)) return new Map()
  const map = new Map()
  for (const file of readdirSync(storiesDir)) {
    if (!file.endsWith('.json')) continue
    try {
      const slug = file.slice(0, -5)
      const data = JSON.parse(readFileSync(new URL('journal-data/stories/' + file, SITE), 'utf8'))
      map.set(slug, data?.title || slug)
    } catch {
      // Ignore unreadable story file
    }
  }
  return map
}

export function istParts(date = new Date()) {
  const shifted = new Date(date.getTime() + 330 * 60_000)
  const y = shifted.getUTCFullYear()
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0')
  const d = String(shifted.getUTCDate()).padStart(2, '0')
  return { day: `${y}-${m}-${d}`, hour: shifted.getUTCHours() }
}

function addDays(dayStr, delta) {
  const [y, m, d] = dayStr.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + delta))
  return dt.toISOString().slice(0, 10)
}

export function createTraffic(studio, Refusal, { now = () => new Date(), practice = false, maxHitsPerMinute = MAX_HITS_PER_MINUTE } = {}) {
  const builtInStories = readBuiltInStories()
  let windowStart = 0
  let windowCount = 0

  function checkRateLimit() {
    const t = now().getTime()
    if (t - windowStart >= 60_000) {
      windowStart = t
      windowCount = 0
    }
    windowCount += 1
    if (windowCount > maxHitsPerMinute) {
      throw new Refusal(429, 'Too many requests.')
    }
  }

  async function isKnownPage(page) {
    if (typeof page !== 'string') return false
    if (STATIC_PAGES.has(page)) return true
    const match = /^journal\/([a-z0-9-]{1,80})$/.exec(page)
    if (!match) return false
    const slug = match[1]
    if (builtInStories.has(slug)) return true
    const { rows } = await studio.query('select 1 from blogs where slug = $1 and live is not null', [slug])
    return rows.length > 0
  }

  async function publicAnswer(pathname, method, text) {
    if (pathname !== '/traffic-live/hit' || method !== 'POST') {
      throw new Refusal(404, 'Not found.')
    }
    if (Buffer.byteLength(text ?? '', 'utf8') > 1024) {
      throw new Refusal(413, 'Request too large.')
    }
    checkRateLimit()

    let body
    try {
      body = text ? JSON.parse(text) : null
    } catch {
      throw new Refusal(400, 'Invalid traffic payload.')
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new Refusal(400, 'Invalid traffic payload.')
    }

    const { page, source, device, visit } = body
    if (!SOURCE_IDS.has(source) || !DEVICES.has(device) || typeof visit !== 'boolean') {
      throw new Refusal(400, 'Invalid traffic payload.')
    }
    if (!(await isKnownPage(page))) {
      throw new Refusal(400, 'Unknown page.')
    }

    const { day, hour } = istParts(now())
    const visits = visit ? 1 : 0
    await studio.query(
      `insert into site_traffic (day, hour, page, source, device, visits, views)
       values ($1::date, $2, $3, $4, $5, $6, 1)
       on conflict (day, hour, page, source, device)
       do update set visits = site_traffic.visits + excluded.visits, views = site_traffic.views + excluded.views`,
      [day, hour, page, source, device, visits]
    )
    return { status: 204, bytes: '' }
  }

  async function readAnalytics(daysParam) {
    const days = Number(daysParam ?? 30)
    if (!ALLOWED_DAYS.has(days)) {
      throw new Refusal(400, 'Days must be 7, 30 or 90.')
    }

    const today = istParts(now()).day
    const startDay = addDays(today, -(days - 1))
    const prevEnd = addDays(startDay, -1)
    const prevStart = addDays(startDay, -days)

    const [{ rows: firstRows }, { rows }, { rows: blogRows }] = await Promise.all([
      studio.query(`select to_char(min(day), 'YYYY-MM-DD') as first_day from site_traffic`),
      studio.query(
        `select to_char(day, 'YYYY-MM-DD') as day, hour, page, source, device, visits, views
         from site_traffic
         where day between $1::date and $2::date`,
        [prevStart, today]
      ),
      studio.query(`select slug, live ->> 'title' as title from blogs where live is not null`),
    ])

    const firstDay = firstRows[0]?.first_day ?? null
    const hasEarlier = Boolean(firstDay && firstDay <= prevStart)

    const liveTitles = new Map(blogRows.map((b) => [b.slug, b.title || b.slug]))
    const dayMap = new Map()
    for (let i = 0; i < days; i++) {
      const d = addDays(startDay, i)
      dayMap.set(d, { day: d, visits: 0, views: 0 })
    }

    const pageTotals = { home: 0, team: 0, gallery: 0, journal: 0 }
    const blogTotals = new Map()
    const sourceTotals = new Map(SOURCES.map((s) => [s.id, { ...s, visits: 0, views: 0 }]))
    const hourTotals = Array.from({ length: 24 }, (_, hour) => ({ hour, visits: 0, views: 0 }))

    let curVisits = 0
    let curViews = 0
    let curPhoneVisits = 0
    let curPhoneViews = 0
    let prevVisits = 0
    let prevViews = 0

    for (const r of rows) {
      const visits = Number(r.visits) || 0
      const views = Number(r.views) || 0
      if (r.day >= startDay) {
        curVisits += visits
        curViews += views
        if (r.device === 'phone') {
          curPhoneVisits += visits
          curPhoneViews += views
        }
        const entry = dayMap.get(r.day)
        if (entry) {
          entry.visits += visits
          entry.views += views
        }
        if (r.page === 'home' || r.page === 'team' || r.page === 'gallery') {
          pageTotals[r.page] += views
        } else if (r.page === 'journal') {
          pageTotals.journal += views
        } else if (r.page.startsWith('journal/')) {
          pageTotals.journal += views
          const slug = r.page.slice('journal/'.length)
          blogTotals.set(slug, (blogTotals.get(slug) || 0) + views)
        }
        const src = sourceTotals.get(r.source)
        if (src) {
          src.visits += visits
          src.views += views
        }
        if (hourTotals[r.hour]) {
          hourTotals[r.hour].visits += visits
          hourTotals[r.hour].views += views
        }
      } else {
        prevVisits += visits
        prevViews += views
      }
    }

    const phoneDenom = curVisits > 0 ? curVisits : curViews
    const phoneNum = curVisits > 0 ? curPhoneVisits : curPhoneViews
    const pagesPerVisit = curVisits > 0 ? Number((curViews / curVisits).toFixed(2)) : 0
    const phoneShare = phoneDenom > 0 ? Math.round((phoneNum / phoneDenom) * 100) : 0

    const prevPagesPerVisit = prevVisits > 0 ? Number((prevViews / prevVisits).toFixed(2)) : 0

    const topBlogs = [...blogTotals.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 5)
      .map(([slug, views]) => {
        const pretty = slug.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
        return {
          slug,
          title: liveTitles.get(slug) || builtInStories.get(slug) || pretty,
          views,
        }
      })

    return {
      days,
      practice,
      firstDay,
      hasEarlier,
      totals: {
        visits: curVisits,
        views: curViews,
        pagesPerVisit,
        phoneShare,
      },
      previous: hasEarlier
        ? {
            visits: prevVisits,
            views: prevViews,
            pagesPerVisit: prevPagesPerVisit,
          }
        : null,
      series: [...dayMap.values()],
      pages: [
        { page: 'home', label: 'Home', views: pageTotals.home },
        { page: 'team', label: 'Team', views: pageTotals.team },
        { page: 'gallery', label: 'Gallery', views: pageTotals.gallery },
        { page: 'journal', label: 'Blogs', views: pageTotals.journal },
      ],
      topBlogs,
      sources: [...sourceTotals.values()],
      hours: hourTotals,
    }
  }

  return {
    publicAnswer,
    routes: {
      'GET /traffic': [ADMINS, ({ query }) => readAnalytics(query.get('days'))],
    },
  }
}
