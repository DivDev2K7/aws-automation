import React, { useDeferredValue, useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { pictureUrl, uploadPicture } from '../blog/picture'
import { Colour } from '../gallery/TileEditor'
import { CardsIcon, CheckIcon, ChevronDownIcon, ChevronUpIcon } from '../icons'
import { Button, ConfirmButton, Field, Toast, plural } from '../quiz/parts'
import { useMediaQuery } from '../StudioShell'
import { ACCENTS, LIMITS, NOTES, ROLES, findProblems, tidyEvent } from './content'

const TABS = [['write', 'Write'], ['all', 'All events']]
let count = 0
const row = ([role, name]) => ({ key: ++count, role, name })

// `values` is what is on screen; `id` is the event being edited, or null for a new one.
export const newEvent = (online) => ({
  id: null,
  dirty: false,
  values: { title: '', series: '', day: '', time: '', online, venue: online ? 'Google Meet' : '', people: [row(['POC', '']), row(['Speaker', ''])], notes: NOTES, points: '', label: '', rounds: '', accent: ACCENTS[0][1], poster: null },
})
const open = (e) => ({ id: e.id, dirty: false, values: { ...e, people: e.people.map(row), points: e.points.join('\n'), rounds: e.rounds.join('\n') } })
const toEvent = ({ id, values: v }) =>
  tidyEvent({ ...v, id, people: v.people.map((p) => [p.role, p.name]), points: v.points.split('\n'), rounds: v.rounds.split('\n') })

function Pages({ event: e }) {
  return (
    <article className="event-pages" style={{ '--event': e.accent }} data-testid="event-preview">
      <div>
        {e.poster && <img src={pictureUrl(e.poster.id)} alt={e.poster.alt} />}
        <p className="event-red">{e.day}</p>
        <p>{e.series}</p>
        <h3>{e.title || 'Untitled'}</h3>
        <p>{e.time}</p>
        <dl>{[...e.people, ['Venue', e.venue]].map(([role, name], i) => <div key={i}><dt>{role}</dt><dd>{name}</dd></div>)}</dl>
      </div>
      <div>
        <h4>{e.notes}</h4>
        <ul>{e.points.map((p, i) => <li key={i}>{p}</li>)}</ul>
        {e.label && <h4>{e.label}</h4>}
        <ul>{e.rounds.map((p, i) => <li key={i}>{p}</li>)}</ul>
      </div>
    </article>
  )
}

export default function EventStudio({ start, draft, setDraft, onBack, onBusyChange }) {
  const isWide = useMediaQuery('(min-width: 1200px)')
  const [tab, setTab] = useState(start)
  const [book, setBook] = useState(null) // { events, originals, version }
  const [bookProblem, setBookProblem] = useState('')
  const [round, setRound] = useState(0)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [message, setMessage] = useState('')
  const [preview, setPreview] = useState(false)
  const [tried, setTried] = useState(false)
  const [search, setSearch] = useState('')
  const timer = useRef(0)
  const headingRef = useRef(null)
  const formRef = useRef(null)
  const input = useRef(null)
  const { values, id, dirty } = draft

  useEffect(() => {
    onBusyChange?.(busy)
  }, [busy, onBusyChange])

  useEffect(() => {
    let active = true
    api('GET', '/events').then(
      (found) => active && setBook(found),
      (error) => active && setBookProblem(error.message)
    )
    return () => {
      active = false
    }
  }, [round])
  useEffect(() => {
    window.scrollTo(0, 0)
    headingRef.current?.focus({ preventScroll: true })
  }, [tab, id])
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (!dirty) return
    const ask = (e) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [dirty])

  function notify(text) {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = setTimeout(() => setMessage(''), 4000)
  }
  function show(next) {
    setDraft(next)
    setTried(false)
    setPreview(false)
    setProblem('')
  }
  const update = (change) => {
    setProblem('')
    setDraft((d) => ({ ...d, dirty: true, values: { ...d.values, ...(typeof change === 'function' ? change(d.values) : change) } }))
  }
  const set = (key) => (e) => update({ [key]: e.target.value })
  const setPerson = (key, change) => update((v) => ({ people: v.people.map((p) => (p.key === key ? { ...p, ...change } : p)) }))

  async function attempt(work) {
    setBusy(true)
    setProblem('')
    try {
      await work()
    } catch (error) {
      setProblem(error.message)
    } finally {
      setBusy(false)
    }
  }
  const send = async (events, text) => {
    const saved = await api('PUT', `/events${book.version ? `?version=${encodeURIComponent(book.version)}` : ''}`, { events })
    setBook(saved)
    notify(text)
    return saved
  }

  const event = toEvent(draft)
  const deferredEvent = useDeferredValue(event)
  const errors = tried ? findProblems(event) : {}
  // An event someone removed while it was being edited is added again.
  const place = book ? book.events.findIndex((e) => e.id === id) : -1
  const original = book?.originals.find((o) => o.id === id)
  const changed = original && JSON.stringify(original) !== JSON.stringify(event)
  function publish() {
    setTried(true)
    if (Object.keys(findProblems(event)).length) {
      setPreview(false)
      requestAnimationFrame(() => requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid=true]')?.focus()))
      return
    }
    attempt(async () => {
      const { events } = await send(place < 0 ? [...book.events, event] : book.events.map((e) => (e.id === id ? event : e)), 'Published on the website.')
      setDraft(open(place < 0 ? events.at(-1) : events[place]))
      setTried(false)
    })
  }
  const remove = (gone) =>
    attempt(async () => {
      await send(book.events.filter((e) => e.id !== gone.id), 'Taken off the website.')
      if (gone.id === id) show(newEvent(true))
    })
  const move = (i, by) =>
    attempt(async () => {
      const events = [...book.events]
      events.splice(i + by, 0, ...events.splice(i, 1))
      await send(events, 'Order changed on the website.')
    })
  async function choose(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (file) attempt(async () => { const poster = { id: await uploadPicture(file), alt: '' }; update({ poster }) })
  }

  const site = import.meta.env.VITE_MAIN_SITE_URL?.trim().replace(/\/$/, '')
  const full = book && place < 0 && book.events.length >= LIMITS.events
  const missing = book?.originals.filter((o) => !book.events.some((e) => e.id === o.id)) ?? []
  const words = search.trim().toLowerCase()
  const listed = (book?.events ?? [])
    .map((e, index) => ({ e, index }))
    .filter(({ e }) => !words || [e.title, e.series, e.venue, e.day].some((t) => (t ?? '').toLowerCase().includes(words)))

  const formFields = (
    <fieldset className="editor-form studio-form-pad" disabled={busy}>
      <div className="editor-section">
        <h3>Event details</h3>
        <Field id="event-title" label="Event name" className="studio-input--headline" maxLength={LIMITS.title} value={values.title} onChange={set('title')} error={errors.title} />
        <div className="quiz-row">
          <Field id="event-day" label="Date" maxLength={LIMITS.day} value={values.day} onChange={set('day')} hint="For example 15th June" error={errors.day} />
          <Field id="event-time" label="Time" maxLength={LIMITS.time} value={values.time} onChange={set('time')} hint="For example 6:00pm – 8:00pm" />
          <Field id="event-series" label="Series" maxLength={LIMITS.series} value={values.series} onChange={set('series')} hint="For example AWS 105" />
        </div>
        <div className="quiz-row quiz-row-2">
          <Field id="event-mode" label="Held" as="select" value={values.online ? 'online' : 'offline'} onChange={(e) => update({ online: e.target.value === 'online' })}>
            <option value="online">Online</option>
            <option value="offline">Offline</option>
          </Field>
          <Field id="event-venue" label={values.online ? 'Where online' : 'Venue'} maxLength={LIMITS.venue} value={values.venue} onChange={set('venue')} hint={values.online ? 'For example Google Meet' : 'For example Kamaraj Auditorium'} error={errors.venue} />
        </div>
      </div>

      <section className="editor-section" aria-label="People">
        <h3>People</h3>
        <datalist id="event-roles">{ROLES.map((r) => <option key={r} value={r} />)}</datalist>
        {values.people.map((p, i) => (
          <div key={p.key} className="event-person">
            <Field id={`person-role-${p.key}`} label={`Role ${i + 1}`} list="event-roles" maxLength={LIMITS.role} value={p.role} onChange={(e) => setPerson(p.key, { role: e.target.value })} />
            <Field id={`person-name-${p.key}`} label={`Name ${i + 1}`} maxLength={LIMITS.name} value={p.name} onChange={(e) => setPerson(p.key, { name: e.target.value })} />
            <Button look="quiet-danger" className="studio-btn-compact" aria-label={`Remove person ${i + 1}`} onClick={() => update((v) => ({ people: v.people.filter((x) => x.key !== p.key) }))}>Remove</Button>
          </div>
        ))}
        {values.people.length < LIMITS.people && <div className="quiz-actions event-more"><Button onClick={() => update((v) => ({ people: [...v.people, row(['', ''])] }))}>Add person</Button></div>}
      </section>

      <section className="editor-section" aria-label="Notes">
        <h3>Notes</h3>
        <Field id="event-notes" label="Heading" maxLength={LIMITS.notes} value={values.notes} onChange={set('notes')} hint="For an event still to come, try “What to expect”" />
        <Field id="event-points" label="Lines" as="textarea" rows={5} value={values.points} onChange={set('points')} hint={`One on each line, up to ${LIMITS.points} lines of ${LIMITS.point} letters`} error={errors.points} />
        <Field id="event-label" label="Second heading (optional)" maxLength={LIMITS.label} value={values.label} onChange={set('label')} hint="For example a quiz or the rounds of a hackathon" error={errors.label} />
        <Field id="event-rounds" label="Lines under it (optional)" as="textarea" rows={3} value={values.rounds} onChange={set('rounds')} hint={`One on each line, up to ${LIMITS.rounds} lines of ${LIMITS.round} letters`} />
      </section>

      <section className="editor-section" aria-label="Poster and colour">
        <h3>Poster <span>optional</span></h3>
        <div className="blog-picture">
          {values.poster && <img src={pictureUrl(values.poster.id)} alt={values.poster.alt || 'Chosen poster'} />}
          <div className="quiz-actions">
            <Button onClick={() => input.current.click()}>{busy ? 'Working…' : values.poster ? 'Change poster' : 'Choose poster'}</Button>
            {values.poster && <Button look="quiet-danger" onClick={() => update({ poster: null })}>Remove poster</Button>}
            <input ref={input} type="file" accept="image/*" hidden onChange={choose} data-testid="poster-file" />
          </div>
        </div>
        {values.poster && <Field id="event-alt" label="Describe the poster" maxLength={LIMITS.alt} value={values.poster.alt} onChange={(e) => update((v) => ({ poster: { ...v.poster, alt: e.target.value } }))} hint="Read out to people who cannot see it" error={errors.alt} />}
        <Colour label="Underline colour" colours={ACCENTS} value={values.accent} onChange={(accent) => update({ accent })} />
      </section>
    </fieldset>
  )

  return (
    <div className="studio-page" data-testid="event-studio">
      <nav className="studio-tabs" aria-label="Events">
        {TABS.map(([name, label]) => (
          <button key={name} type="button" aria-current={tab === name ? 'page' : undefined} disabled={busy} onClick={() => { setProblem(''); setTab(name) }}>{label}</button>
        ))}
      </nav>
      <div className="studio-page-head">
        <h2 ref={headingRef} tabIndex={-1}>{tab === 'all' ? 'All events' : id ? 'Edit event' : 'New event'}</h2>
        <Button look="quiet" onClick={onBack} disabled={busy} data-testid="to-cards">
          <CardsIcon />
          <span>All cards</span>
        </Button>
      </div>
      {bookProblem ? (
        <div className="quiz-problem" role="alert">
          <p>{bookProblem}</p>
          <Button onClick={() => { setBookProblem(''); setRound(round + 1) }}>Try again</Button>
        </div>
      ) : !book ? (
        <p className="quiz-summary" role="status">Loading events…</p>
      ) : tab === 'all' ? (
        <>
          <div className="studio-list-shell">
            <div className="studio-list-toolbar">
              <Field
                id="event-search"
                label="Search events"
                type="search"
                wrapperClassName="quiz-field--search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {site && <a className="studio-btn studio-btn-secondary" href={site} target="_blank" rel="noreferrer">View on website</a>}
              <p className="studio-list-count">In the order of the Events book · {plural(listed.length, 'event')}</p>
            </div>
            {listed.length === 0 ? (
              <div className="studio-list-empty">
                <h3>No events match</h3>
                <p>No events in the book match your search.</p>
                {search && <Button onClick={() => setSearch('')}>Clear search</Button>}
              </div>
            ) : (
              <ul className="studio-list-rows">
                {listed.map(({ e, index }) => (
                  <li key={e.id} className="studio-list-row" data-testid="event-row">
                    <span className="event-pos" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                    <div className="studio-list-main">
                      <h3>{e.title}</h3>
                      <p className="quiz-meta">{[e.day, e.series, e.venue].filter(Boolean).join(' / ')}</p>
                    </div>
                    <div className="studio-list-actions">
                      <ConfirmButton
                        className="studio-btn-compact"
                        skip={!dirty || id === e.id}
                        confirm="Lose unsaved event?"
                        disabled={busy}
                        aria-label={dirty ? undefined : `Edit: ${e.title}`}
                        onConfirm={() => { if (!dirty || id !== e.id) show(open(e)); setTab('write') }}
                      >
                        Edit
                      </ConfirmButton>
                      <Button className="studio-btn-icon" disabled={busy || index === 0} aria-label={`Move ${e.title} up`} onClick={() => move(index, -1)}>
                        <ChevronUpIcon />
                      </Button>
                      <Button className="studio-btn-icon" disabled={busy || index === book.events.length - 1} aria-label={`Move ${e.title} down`} onClick={() => move(index, 1)}>
                        <ChevronDownIcon />
                      </Button>
                      <ConfirmButton look="quiet-danger" className="studio-btn-compact" disabled={busy || book.events.length === 1} confirm="Confirm remove" onConfirm={() => remove(e)}>
                        Remove
                      </ConfirmButton>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {missing.length > 0 && (
            <>
              <h3 className="event-missing-title">Removed original events</h3>
              <div className="studio-list-shell">
                <ul className="studio-list-rows">
                  {missing.map((e) => (
                    <li key={e.id} className="studio-list-row">
                      <div className="studio-list-main">
                        <h3>{e.title}</h3>
                      </div>
                      <Button className="studio-btn-compact" disabled={busy || book.events.length >= LIMITS.events} aria-label={`Put back ${e.title}`} onClick={() => attempt(() => send([...book.events, e], 'Back on the website.'))}>
                        Put back
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </>
      ) : (
        <div ref={formRef}>
          {!isWide && (
            <div className="studio-page-head" style={{ marginBottom: 16 }}>
              <span className="quiz-summary" style={{ margin: 0 }}>Switch to Preview to check the book pages</span>
              <Button aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? 'Back to writing' : 'Preview'}</Button>
            </div>
          )}

          {isWide ? (
            <div className="editor-split">
              <div className="editor-pane-write">{formFields}</div>
              <aside className="editor-pane-preview" aria-label="Preview">
                <div className="editor-preview-head">
                  <h3>Preview</h3>
                  <span>Live</span>
                </div>
                <Pages event={deferredEvent} />
              </aside>
            </div>
          ) : preview ? (
            <Pages event={event} />
          ) : (
            formFields
          )}

          {problem && <p className="quiz-problem" role="alert">{problem}</p>}

          <div className="studio-action-bar">
            <div className="studio-action-state">
              {place >= 0 && !dirty && <CheckIcon />}
              <span data-testid="event-state">
                {place >= 0
                  ? (dirty ? 'On the website, with changes not published' : 'On the website')
                  : full
                    ? `The book is full at ${LIMITS.events} events. Remove one first.`
                    : 'Not on the website yet'}
              </span>
            </div>
            <div className="quiz-actions">
              <ConfirmButton look="quiet" skip={!dirty} disabled={busy} confirm="Lose unsaved event?" onConfirm={() => show(newEvent(values.online))}>New event</ConfirmButton>
              {changed && <ConfirmButton disabled={busy} confirm="Lose all changes?" onConfirm={() => { show({ ...open(original), dirty: true }); notify('Original filled in. Publish to use it.') }}>Fill in the original</ConfirmButton>}
              <ConfirmButton look="primary" disabled={busy || full} confirm="Confirm publish" onConfirm={publish}>
                {busy ? 'Working…' : place >= 0 ? 'Publish changes' : 'Publish'}
              </ConfirmButton>
            </div>
          </div>
        </div>
      )}
      <Toast message={message} testId="event-message" />
    </div>
  )
}
