import React from 'react'
import { plural } from './quiz/parts'

// What the dashboard and the cards show about each job. `s` is the server's summary, which may not have arrived.
const count = {
  'create-quiz': ({ quiz: q }) => [plural(q.questions, 'question'), q.drafts && plural(q.drafts, 'quiz draft'), q.published && `${q.published} published`],
  'upload-blog': ({ blog: b }) => [`${plural(b.live, 'blog')} on the website`, b.drafts && `${b.drafts} not published`],
  'gallery-updation': ({ gallery: g }) => [`${plural(g.photos, 'photo')} on the wall`],
  'showcase-event': ({ event: e }) => [`${plural(e.count, 'event')} in the book`],
}
export const statusOf = (id, s) => (s ? count[id](s).filter(Boolean).join(', ') : '')

const pictures = {
  'create-quiz': ({ quiz: { sample } }) =>
    sample && (
      <span className="peek peek-quiz">
        <b>{sample.text}</b>
        {sample.options.slice(0, 2).map((o, i) => <i key={i}>{o}</i>)}
      </span>
    ),
  'upload-blog': ({ blog: { latest } }) =>
    latest && (
      <span className="peek peek-blog">
        {latest.image && <img src={`/api/media/${latest.image}`} alt="" />}
        <b>{latest.title}</b>
      </span>
    ),
  'gallery-updation': ({ gallery: { tiles } }) =>
    tiles.length > 0 && <span className="peek peek-gallery">{tiles.map((id) => <img key={id} src={`/api/gallery/${id}`} alt="" />)}</span>,
  'showcase-event': ({ event: { last } }) =>
    last && (
      <span className="peek peek-event" style={{ '--event': last.accent }}>
        <i>{last.day}</i>
        <b>{last.title}</b>
        <i>{last.series}</i>
      </span>
    ),
}
export const Peek = ({ id, summary }) => (summary && pictures[id](summary)) || null
