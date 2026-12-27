import React, { useEffect, useRef, useState } from 'react'
import { api } from './api'
import { cardsFor } from './cards'
import { RocketIcon } from './icons'
import { plural } from './quiz/parts'
import { useMediaQuery } from './StudioShell'

const PERIODS = [7, 30, 90]
const fmt = new Intl.NumberFormat('en-US')
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function formatDay(dayStr) {
  if (!dayStr) return ''
  const [y, m, d] = dayStr.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

function formatShortDay(dayStr) {
  if (!dayStr) return ''
  const [, m, d] = dayStr.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]}`
}

function formatHourRange(hour) {
  const h12 = (h) => {
    const suffix = h >= 12 && h < 24 ? 'pm' : 'am'
    const base = h % 12 === 0 ? 12 : h % 12
    return { base, suffix }
  }
  const start = h12(hour)
  const end = h12((hour + 1) % 24)
  if (start.suffix === end.suffix) return `${start.base} to ${end.base} ${end.suffix}`
  return `${start.base} ${start.suffix} to ${end.base} ${end.suffix}`
}

function describeChange(current, previous, days) {
  if (previous === null || previous === undefined) return ''
  if (previous === 0) {
    return current > 0 ? `Up from none in the ${days} before` : `Same as the ${days} before`
  }
  const pct = Math.round(((current - previous) / previous) * 100)
  if (pct === 0) return `Same as the ${days} before`
  return `${Math.abs(pct)}% ${pct > 0 ? 'more' : 'less'} than the ${days} before`
}

// Choose a tight, readable ceiling just above the highest data point (e.g. 55 -> 60, not 100).
function niceCeiling(maxVal) {
  if (maxVal <= 4) return 5
  const raw = maxVal * 1.1
  const pow = Math.pow(10, Math.floor(Math.log10(raw)))
  for (const step of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) {
    const cand = step * pow
    if (cand >= raw) return Math.ceil(cand)
  }
  return Math.ceil(raw)
}

function TrafficChart({ series, metric, onMetricChange }) {
  const [activeIdx, setActiveIdx] = useState(null)
  const n = series.length
  const values = series.map((d) => d[metric])
  const peakIdx = values.reduce((best, v, i) => (v > values[best] ? i : best), 0)
  const peakVal = values[peakIdx] ?? 0
  const yMax = niceCeiling(peakVal)
  const yMid = Math.round(yMax / 2)

  // Normalized 0..1000 x 0..200 coordinate space for vector-effect="non-scaling-stroke" line;
  // text labels live in HTML around/over the SVG so font size stays an exact 13px at every width.
  const W = 1000
  const H = 200
  const xPct = (i) => (n <= 1 ? 50 : (i / (n - 1)) * 100)
  const yPct = (v) => 100 - (v / yMax) * 92
  const xCoord = (i) => (n <= 1 ? W / 2 : (i / (n - 1)) * W)
  const yCoord = (v) => H - (v / yMax) * (H * 0.92)

  const linePoints = series.map((d, i) => `${xCoord(i).toFixed(1)},${yCoord(d[metric]).toFixed(1)}`).join(' ')
  const midIdx = Math.floor((n - 1) / 2)
  const shownIdx = activeIdx !== null ? activeIdx : peakIdx
  const shownPoint = series[shownIdx]

  function onPointerMove(e) {
    if (!n) return
    const rect = e.currentTarget.getBoundingClientRect()
    const rel = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    setActiveIdx(Math.round(rel * (n - 1)))
  }

  function onKeyDown(e) {
    if (!n) return
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      setActiveIdx((i) => (i === null ? 0 : Math.min(n - 1, i + 1)))
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      setActiveIdx((i) => (i === null ? n - 1 : Math.max(0, i - 1)))
    } else if (e.key === 'Home') {
      e.preventDefault()
      setActiveIdx(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      setActiveIdx(n - 1)
    }
  }

  return (
    <section className="indigo-chart-wrap" aria-labelledby="chart-traffic-title">
      <div className="indigo-chart-head">
        <div className="indigo-chart-status">
          <h3 id="chart-traffic-title" className="sr-only">Traffic over time</h3>
          <span className="indigo-chart-readout" role="status" aria-live="polite">
            {shownPoint
              ? `${activeIdx !== null ? '' : 'Peak: '}${fmt.format(shownPoint[metric])} ${metric === 'visits' ? 'visits' : 'pages'} · ${formatShortDay(shownPoint.day)}`
              : 'No data'}
          </span>
        </div>
        <div className="indigo-metric-switch" role="group" aria-label="Chart metric">
          <button
            type="button"
            aria-pressed={metric === 'visits'}
            onClick={() => onMetricChange('visits')}
            data-testid="metric-visits"
          >
            Visits
          </button>
          <button
            type="button"
            aria-pressed={metric === 'views'}
            onClick={() => onMetricChange('views')}
            data-testid="metric-views"
          >
            Pages opened
          </button>
        </div>
      </div>

      <div className="indigo-chart-frame">
        <div className="indigo-y-axis" aria-hidden="true">
          <span>{fmt.format(yMax)}</span>
          <span>{fmt.format(yMid)}</span>
          <span>0</span>
        </div>

        <div
          className="indigo-svg-host"
          tabIndex={0}
          role="slider"
          aria-label="Daily traffic chart. Use left and right arrow keys to inspect each day."
          aria-valuemin={1}
          aria-valuemax={Math.max(n, 1)}
          aria-valuenow={(shownIdx ?? 0) + 1}
          aria-valuetext={shownPoint ? `${formatDay(shownPoint.day)}: ${shownPoint[metric]}` : ''}
          onMouseMove={onPointerMove}
          onMouseLeave={() => setActiveIdx(null)}
          onKeyDown={onKeyDown}
          onBlur={() => setActiveIdx(null)}
        >
          <svg className="dash-svg-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
            <line className="indigo-grid" x1="0" x2={W} y1={yCoord(yMax)} y2={yCoord(yMax)} vectorEffect="non-scaling-stroke" />
            <line className="indigo-grid" x1="0" x2={W} y1={yCoord(yMid)} y2={yCoord(yMid)} vectorEffect="non-scaling-stroke" />
            <line className="indigo-grid" x1="0" x2={W} y1={H} y2={H} vectorEffect="non-scaling-stroke" />
            {activeIdx !== null && (
              <line
                className="indigo-cursor"
                x1={xCoord(activeIdx)}
                x2={xCoord(activeIdx)}
                y1="0"
                y2={H}
                vectorEffect="non-scaling-stroke"
              />
            )}
            <polyline className="indigo-line" points={linePoints} vectorEffect="non-scaling-stroke" />
          </svg>

          {/* Peak / active dot rendered cleanly in CSS pixels so it never stretches */}
          {shownPoint && (
            <span
              className={'indigo-dot' + (activeIdx !== null ? ' is-active' : '')}
              style={{ left: `${xPct(shownIdx)}%`, top: `${yPct(shownPoint[metric])}%` }}
              aria-hidden="true"
            />
          )}
        </div>

        <div className="indigo-x-axis" aria-hidden="true">
          <span>{series[0] ? formatShortDay(series[0].day) : ''}</span>
          <span>{series[midIdx] ? formatShortDay(series[midIdx].day) : ''}</span>
          <span>{series[n - 1] ? formatShortDay(series[n - 1].day) : ''}</span>
        </div>
      </div>

      <table className="sr-only">
        <caption>Daily {metric === 'visits' ? 'visits' : 'pages opened'}</caption>
        <thead>
          <tr><th>Day</th><th>Count</th></tr>
        </thead>
        <tbody>
          {series.map((d) => (
            <tr key={d.day}><td>{d.day}</td><td>{d[metric]}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function HoursChart({ hours }) {
  const [activeHour, setActiveHour] = useState(null)
  const maxV = Math.max(...hours.map((h) => h.visits), 1)
  const peak = hours.reduce((best, h) => (h.visits > best.visits ? h : best), hours[0])
  const peakThreshold = Math.max(1, maxV * 0.72)

  function onPointerMove(e) {
    const rect = e.currentTarget.getBoundingClientRect()
    const rel = Math.max(0, Math.min(0.999, (e.clientX - rect.left) / rect.width))
    setActiveHour(Math.floor(rel * 24))
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      setActiveHour((h) => (h === null ? 0 : Math.min(23, h + 1)))
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      setActiveHour((h) => (h === null ? 23 : Math.max(0, h - 1)))
    } else if (e.key === 'Home') {
      e.preventDefault()
      setActiveHour(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      setActiveHour(23)
    }
  }

  const shown = activeHour !== null ? hours[activeHour] : null

  return (
    <section className="dash-section" aria-labelledby="chart-hours-title">
      <div className="dash-section-head">
        <h3 id="chart-hours-title">Busiest hours</h3>
        <span className="dash-section-note tnum" role="status" aria-live="polite">
          {shown
            ? `${String(shown.hour).padStart(2, '0')}:00 IST · ${fmt.format(shown.visits)} ${shown.visits === 1 ? 'visit' : 'visits'}`
            : peak
              ? `Busiest from ${formatHourRange(peak.hour)}`
              : 'India time'}
        </span>
      </div>

      <div
        className="hours-svg-host"
        tabIndex={0}
        role="slider"
        aria-label="Busiest hours chart in India time. Use left and right arrow keys to inspect each hour."
        aria-valuemin={0}
        aria-valuemax={23}
        aria-valuenow={activeHour ?? peak?.hour ?? 0}
        aria-valuetext={
          (shown || peak)
            ? `${String((shown || peak).hour).padStart(2, '0')}:00 IST: ${(shown || peak).visits} visits`
            : ''
        }
        onMouseMove={onPointerMove}
        onMouseLeave={() => setActiveHour(null)}
        onKeyDown={onKeyDown}
        onBlur={() => setActiveHour(null)}
      >
        <svg className="dash-svg-chart hours-svg" viewBox="0 0 240 84" preserveAspectRatio="none" aria-hidden="true">
          {hours.map((h) => {
            const bh = h.visits > 0 ? Math.max(4, (h.visits / maxV) * 76) : 2
            const isPeak = h.visits >= peakThreshold && h.visits > 0
            const isHot = activeHour === h.hour
            return (
              <rect
                key={h.hour}
                className={'hours-bar' + (isPeak ? ' is-peak' : '') + (isHot ? ' is-active' : '')}
                x={h.hour * 10 + 2}
                y={82 - bh}
                width="6"
                height={bh}
                rx="1"
              />
            )
          })}
        </svg>
        <div className="hours-x-axis" aria-hidden="true">
          <span>12 am</span>
          <span>6 am</span>
          <span>12 pm</span>
          <span>6 pm</span>
          <span>11 pm</span>
        </div>
      </div>

      <table className="sr-only">
        <caption>Visits by hour (India time)</caption>
        <thead><tr><th>Hour</th><th>Visits</th></tr></thead>
        <tbody>
          {hours.map((h) => (
            <tr key={h.hour}><td>{h.hour}:00</td><td>{h.visits}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function summarizeInline(id, data) {
  if (!data) return null
  if (id === 'upload-blog') {
    const blogs = data.blogs?.blogs
    return blogs ? plural(blogs.filter((b) => b.live).length, 'blog') : null
  }
  if (id === 'gallery-updation') {
    const wall = data.gallery
    return wall ? plural(wall.tiles.length, 'photo') : null
  }
  if (id === 'showcase-event') {
    const events = data.events?.events
    return events ? plural(events.length, 'event') : null
  }
  if (id === 'create-quiz') {
    const quizzes = data.quizzes
    return quizzes ? plural(quizzes.length, 'quiz') : null
  }
  return null
}

export default function Dashboard({ admin, onOpen, cameFrom, days, onDaysChange }) {
  const isWide = useMediaQuery('(min-width: 1180px)')
  const showInlinePeriods = !isWide
  const openRef = useRef(null)
  const launchTimerRef = useRef(0)
  const isAdmin = admin.role === 'admin'

  const [metric, setMetric] = useState('visits')
  const [launching, setLaunching] = useState(false)

  const [traffic, setTraffic] = useState(null)
  const [trafficLoading, setTrafficLoading] = useState(isAdmin)
  const [trafficError, setTrafficError] = useState('')
  const [trafficRound, setTrafficRound] = useState(0)

  const [contentData, setContentData] = useState({
    blogs: null,
    quizzes: null,
    gallery: null,
    events: null,
  })

  useEffect(() => {
    if (cameFrom === 'cards') openRef.current?.focus()
    return () => clearTimeout(launchTimerRef.current)
  }, [cameFrom])

  useEffect(() => {
    let active = true
    const reqs = isAdmin
      ? [
          api('GET', '/blogs').catch(() => null),
          api('GET', '/quizzes').catch(() => null),
          api('GET', '/gallery').catch(() => null),
          api('GET', '/events').catch(() => null),
        ]
      : [api('GET', '/blogs').catch(() => null)]

    Promise.all(reqs).then(([blogs, quizzes, gallery, events]) => {
      if (!active) return
      setContentData({
        blogs,
        quizzes: isAdmin ? quizzes : null,
        gallery: isAdmin ? gallery : null,
        events: isAdmin ? events : null,
      })
    })
    return () => {
      active = false
    }
  }, [isAdmin])

  useEffect(() => {
    if (!isAdmin) return undefined
    let active = true
    setTrafficLoading(true)
    setTrafficError('')
    api('GET', `/traffic?days=${days}`)
      .then((res) => {
        if (!active) return
        setTraffic(res)
        setTrafficLoading(false)
      })
      .catch((err) => {
        if (!active) return
        setTrafficError(err.message || 'Could not load website traffic.')
        setTrafficLoading(false)
      })
    return () => {
      active = false
    }
  }, [isAdmin, days, trafficRound])

  function handleLaunch() {
    if (launching) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      onOpen('cards')
      return
    }
    setLaunching(true)
    launchTimerRef.current = setTimeout(() => {
      setLaunching(false)
      onOpen('cards')
    }, 350)
  }

  const cards = cardsFor(admin)
  const hasVisits = Boolean(traffic && (traffic.totals.visits > 0 || traffic.totals.views > 0))
  const maxPageViews = traffic ? Math.max(...traffic.pages.map((p) => p.views), 1) : 1
  const latestBlog = contentData.blogs?.blogs?.[0] ?? null

  return (
    <div className="dash-root" data-testid="home">
      <div className="launch-strip">
        <button
          ref={openRef}
          type="button"
          className={'launch-btn' + (launching ? ' is-launching' : '')}
          disabled={launching}
          onClick={handleLaunch}
          data-testid="open-cards"
        >
          <span className="launch-label">Main website updation</span>
          <i className="launch-rocket-box" aria-hidden="true">
            <RocketIcon />
          </i>
        </button>
      </div>

      {isAdmin ? (
        <>
          <section className="dash-indigo" aria-label="Website traffic summary">
            <div className="dash-indigo-meta">
              <div className="dash-indigo-notes">
                <span>
                  {traffic?.firstDay ? `Counting since ${formatDay(traffic.firstDay)}` : 'Website traffic'}
                </span>
                {traffic?.practice && (
                  <span data-testid="practice-badge">Practice numbers</span>
                )}
              </div>
              {showInlinePeriods && (
                <div className="dash-period-inline" role="group" aria-label="Time period">
                  {PERIODS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={days === p}
                      onClick={() => onDaysChange(p)}
                      data-testid={`period-${p}`}
                    >
                      {p} days
                    </button>
                  ))}
                </div>
              )}
            </div>

            {trafficError ? (
              <div className="dash-indigo-state" role="alert" data-testid="traffic-error">
                <p>{trafficError}</p>
                <button
                  type="button"
                  className="studio-btn studio-btn-secondary"
                  onClick={() => setTrafficRound((r) => r + 1)}
                  data-testid="traffic-retry"
                >
                  Try again
                </button>
              </div>
            ) : trafficLoading && !traffic ? (
              <p className="dash-indigo-state" role="status">Loading traffic numbers…</p>
            ) : traffic && !hasVisits ? (
              <div className="dash-indigo-state" data-testid="traffic-empty">
                <h2 className="dash-empty-title">No visits recorded yet</h2>
                <p>Daily visits, pages opened, top blogs, sources, and busiest hours appear once visitors open the website.</p>
              </div>
            ) : traffic && hasVisits ? (
              <>
                <div className="dash-hero-grid">
                  <div className="dash-hero-visits" data-testid="kpi-visits">
                    <h2 className="sr-only">Visits</h2>
                    <strong className="dash-kpi-value tnum">{fmt.format(traffic.totals.visits)}</strong>
                    <p className="dash-hero-sub">visits in the last {days} days</p>
                    {traffic.hasEarlier && (
                      <p className="dash-hero-compare">{describeChange(traffic.totals.visits, traffic.previous?.visits, days)}</p>
                    )}
                  </div>

                  <dl className="dash-quiet-list">
                    <div data-testid="kpi-views">
                      <dt>Pages opened</dt>
                      <dd className="dash-kpi-value tnum">{fmt.format(traffic.totals.views)}</dd>
                    </div>
                    <div data-testid="kpi-ppv">
                      <dt>Pages per visit</dt>
                      <dd className="dash-kpi-value tnum">{traffic.totals.pagesPerVisit}</dd>
                    </div>
                    <div data-testid="kpi-phone">
                      <dt>From phones</dt>
                      <dd className="dash-kpi-value tnum">{traffic.totals.phoneShare}%</dd>
                    </div>
                  </dl>
                </div>

                <TrafficChart series={traffic.series} metric={metric} onMetricChange={setMetric} />
              </>
            ) : null}
          </section>

          {traffic && hasVisits && (
            <div className="dash-body">
              <div className="dash-row-unequal">
                <section className="dash-section" aria-labelledby="dash-blogs-title">
                  <h3 id="dash-blogs-title">Most read blogs</h3>
                  {traffic.topBlogs.length === 0 ? (
                    <p className="dash-section-note">No blog reads recorded in this period.</p>
                  ) : (
                    <ol className="dash-contents-list">
                      {traffic.topBlogs.map((b) => (
                        <li key={b.slug}>
                          <span className="dash-contents-title">{b.title}</span>
                          <b className="dash-contents-num tnum">{fmt.format(b.views)}</b>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>

                <section className="dash-section" aria-labelledby="dash-pages-title">
                  <h3 id="dash-pages-title">Pages</h3>
                  <ul className="dash-table-bars">
                    {traffic.pages.map((p) => (
                      <li key={p.page}>
                        <div className="dash-table-row">
                          <span>{p.label}</span>
                          <strong className="tnum">{fmt.format(p.views)}</strong>
                        </div>
                        <div className="dash-thin-track" aria-hidden="true">
                          <span style={{ width: `${Math.round((p.views / maxPageViews) * 100)}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              <div className="dash-row-unequal">
                <section className="dash-section" aria-labelledby="dash-sources-title">
                  <h3 id="dash-sources-title">Where visitors come from</h3>
                  <ul className="dash-table-plain">
                    {traffic.sources.map((s) => (
                      <li key={s.id}>
                        <span>{s.label}</span>
                        <strong className="tnum">{fmt.format(s.visits)}</strong>
                      </li>
                    ))}
                  </ul>
                </section>

                <HoursChart hours={traffic.hours} />
              </div>
            </div>
          )}
        </>
      ) : (
        <section className="dash-indigo dash-indigo--editorial" aria-label="Latest blog">
          <div className="dash-indigo-meta">
            <span>Latest blog</span>
            {latestBlog && <span>{latestBlog.live ? 'Live on the website' : 'Draft'}</span>}
          </div>
          {latestBlog ? (
            <button type="button" className="dash-editorial-open" onClick={() => onOpen('blog')}>
              <h2>{latestBlog.title}</h2>
              <span>Open in blog editor</span>
            </button>
          ) : (
            <p className="dash-indigo-state">No blogs written yet.</p>
          )}
        </section>
      )}

      <footer className="dash-now-line" aria-label="On the website now">
        <span className="dash-now-prefix">On the website:</span>
        <ul className="dash-now-links">
          {cards.map((card) => (
            <li key={card.id}>
              <button type="button" className="dash-now-btn" onClick={() => onOpen(card.view)}>
                {summarizeInline(card.id, contentData) || card.navLabel}
              </button>
            </li>
          ))}
        </ul>
      </footer>
    </div>
  )
}
