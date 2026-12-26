// What an event is made of, and the rules for it. The events screen and the server both use this file.
export const LIMITS = { events: 20, day: 30, series: 30, title: 60, time: 60, people: 5, role: 14, name: 60, venue: 60, notes: 40, points: 6, point: 160, label: 60, rounds: 5, round: 120, alt: 200 }
export const ACCENTS = [['Orange', '#ff9900'], ['Purple', '#b99aff'], ['Mint', '#8ee0cf'], ['Coral', '#ff7a59'], ['Yellow', '#f3d27a'], ['Blue', '#8bcbff']]
export const ROLES = ['POC', 'Speaker', 'Host', 'Hosts', 'Judge']
export const NOTES = 'What we covered'

const line = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const list = (value) => (Array.isArray(value) ? value : [])
const lines = (value, most, max) => list(value).map((v) => line(v, max)).filter(Boolean).slice(0, most)

export function tidyEvent(e) {
  const poster = typeof e?.poster?.id === 'string' && /^[\da-f-]{36}$/.test(e.poster.id) ? { id: e.poster.id, alt: line(e.poster.alt, LIMITS.alt) } : null
  return {
    id: typeof e?.id === 'string' && /^[\w-]{1,40}$/.test(e.id) ? e.id : '',
    title: line(e?.title, LIMITS.title),
    series: line(e?.series, LIMITS.series),
    day: line(e?.day, LIMITS.day),
    time: line(e?.time, LIMITS.time),
    online: Boolean(e?.online),
    venue: line(e?.venue, LIMITS.venue),
    people: list(e?.people).map((p) => [line(p?.[0], LIMITS.role) || 'With', line(p?.[1], LIMITS.name)]).filter(([, name]) => name).slice(0, LIMITS.people),
    notes: line(e?.notes, LIMITS.notes) || NOTES,
    points: lines(e?.points, LIMITS.points, LIMITS.point),
    label: line(e?.label, LIMITS.label),
    rounds: lines(e?.rounds, LIMITS.rounds, LIMITS.round),
    accent: /^#[0-9a-f]{6}$/i.test(e?.accent) ? e.accent.toLowerCase() : ACCENTS[0][1],
    poster,
  }
}

// Field name -> what is wrong.
export function findProblems(e) {
  const problems = {}
  if (!e.title) problems.title = 'Give the event a name.'
  if (!e.day) problems.day = 'Add the date.'
  if (!e.venue) problems.venue = e.online ? 'Say where it is held, such as Google Meet.' : 'Add the venue.'
  if (!e.points.length) problems.points = 'Add at least one line.'
  if (e.rounds.length && !e.label) problems.label = 'Give this list a heading.'
  if (e.poster && !e.poster.alt) problems.alt = 'Describe the poster for people who cannot see it.'
  return problems
}

// The website's own events have the venue among the people and no ids.
export const fromSite = (e, i) =>
  tidyEvent({
    ...e, id: `original-${i + 1}`, label: e.format.label, rounds: e.format.rounds,
    people: e.people.filter(([role]) => role !== 'Venue'), venue: e.people.find(([role]) => role === 'Venue')?.[1], online: e.people.some(([role, name]) => role === 'Venue' && /meet|zoom|teams|online/i.test(name)),
  })
export const toSite = ({ day, series, title, time, accent, people, venue, notes, points, label, rounds }) => ({
  day, series, title, time, accent, people: [...people, ['Venue', venue]], points, format: { label, rounds }, ...(notes !== NOTES && { notes }),
})
