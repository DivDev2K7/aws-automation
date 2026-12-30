import React from 'react'
import { readingMinutes } from './content'
import { readMarks } from './marks'
import { pictureUrl } from './picture'

const inline = (text) =>
  readMarks(text).map(({ text: words, bold, italic, code, href }, i) => {
    let shown = code ? <code>{words}</code> : words
    if (href) shown = <a href={href} target="_blank" rel="noopener noreferrer">{shown}</a>
    if (italic) shown = <em>{shown}</em>
    if (bold) shown = <strong>{shown}</strong>
    return <React.Fragment key={i}>{shown}</React.Fragment>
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
