import React from 'react'
import { readingMinutes } from './content'
import { pictureUrl } from './picture'

// The same marks as the website: `code`, *emphasis* and [words](https://address). Never HTML.
const MARKS = /(`[^`]+`|\*[^*]+\*|\[[^\]]{1,300}\]\((?:https?:\/\/|mailto:)[^)\s]{1,2000}\))/i
const LINK = /^\[([^\]]+)\]\(([^)\s]+)\)$/
const inline = (text) =>
  text.split(MARKS).map((part, i) => {
    if (i % 2 === 0) return part
    if (part[0] === '`') return <code key={i}>{part.slice(1, -1)}</code>
    if (part[0] === '*') return <em key={i}>{part.slice(1, -1)}</em>
    const [, words, address] = LINK.exec(part)
    return <a key={i} href={address} target="_blank" rel="noopener noreferrer">{words}</a>
  })

function Block({ b }) {
  switch (b.type) {
    case 'text': return <p>{inline(b.text)}</p>
    case 'heading': return <h4>{inline(b.text)}</h4>
    case 'note': return <aside>{inline(b.text)}</aside>
    case 'quote': return <blockquote><p>{inline(b.text)}</p>{b.cite && <cite>{b.cite}</cite>}</blockquote>
    case 'qa': return <div><h4>{inline(b.q)}</h4><p>{inline(b.a)}</p></div>
    case 'code': return <figure><pre tabIndex={0}><code>{b.code}</code></pre>{b.caption && <figcaption>{inline(b.caption)}</figcaption>}</figure>
    case 'image': return <figure><img src={pictureUrl(b.media)} alt={b.alt ?? ''} />{b.caption && <figcaption>{inline(b.caption)}</figcaption>}</figure>
    case 'list': {
      const List = b.ordered ? 'ol' : 'ul'
      return <List>{b.items.map((t, i) => <li key={i}>{inline(t)}</li>)}</List>
    }
    default: return null
  }
}

export default function Preview({ blog, topics }) {
  const topic = topics.find((t) => t.id === blog.topic)?.name
  return (
    <article className="blog-preview" data-testid="blog-preview">
      <p className="quiz-meta">{[topic, blog.author, `${readingMinutes(blog.body)} min read`].filter(Boolean).join(' / ')}</p>
      <h3>{blog.title || 'Untitled'}</h3>
      {blog.dek && <p className="blog-dek">{blog.dek}</p>}
      {blog.image && <img src={pictureUrl(blog.image)} alt={blog.imageAlt ?? ''} />}
      {blog.body.map((b, i) => <Block key={i} b={b} />)}
      {blog.tags.length > 0 && <p className="quiz-meta">{blog.tags.join(', ')}</p>}
    </article>
  )
}
