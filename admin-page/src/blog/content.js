// What a blog is made of, and the rules for it. The editor and the server both use this file.
export const LIMITS = { title: 200, dek: 400, author: 80, tags: 6, tag: 30, blocks: 200, text: 6000, short: 300 }

const line = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const long = (value, max) => String(value ?? '').replace(/\r\n?/g, '\n').slice(0, max)
const list = (value) => (Array.isArray(value) ? value : [])
const mediaId = (value) => (typeof value === 'string' && /^[\w-]{1,60}$/.test(value) ? value : '')

// One block, tidied. Text pasted with empty lines becomes several paragraphs; empty blocks disappear.
function tidyBlock(b) {
  const { text, short } = LIMITS
  switch (b?.type) {
    case 'text':
      return long(b.text, 60000).split(/\n\s*\n/).map((t) => line(t, text)).filter(Boolean).map((t) => ({ type: 'text', text: t }))
    case 'heading':
    case 'note': {
      const t = line(b.text, b.type === 'note' ? text : short)
      return t ? [{ type: b.type, text: t }] : []
    }
    case 'quote': {
      const t = line(b.text, text)
      const cite = line(b.cite, short)
      return t ? [{ type: 'quote', text: t, ...(cite && { cite }) }] : []
    }
    case 'list': {
      const items = list(b.items).map((i) => line(i, text)).filter(Boolean).slice(0, 100)
      return items.length ? [{ type: 'list', items, ...(b.ordered && { ordered: true }) }] : []
    }
    case 'code': {
      const code = long(b.code, text).replace(/^\n+|\s+$/g, '')
      return code ? [{ type: 'code', lang: line(b.lang, 30), code, caption: line(b.caption, short) }] : []
    }
    case 'qa': {
      const q = line(b.q, short)
      const a = line(b.a, text)
      return q || a ? [{ type: 'qa', q, a }] : []
    }
    case 'image': {
      const media = mediaId(b.media)
      const alt = line(b.alt, short)
      return media ? [{ type: 'image', media, caption: line(b.caption, short), ...(alt && { alt }) }] : []
    }
    default:
      return []
  }
}

export function tidyBlog(raw) {
  const tags = [...new Map(list(raw?.tags).map((t) => line(t, LIMITS.tag)).filter(Boolean).map((t) => [t.toLowerCase(), t])).values()]
  const image = mediaId(raw?.image)
  const imageAlt = line(raw?.imageAlt, LIMITS.short)
  return {
    title: line(raw?.title, LIMITS.title),
    dek: line(raw?.dek, LIMITS.dek),
    author: line(raw?.author, LIMITS.author),
    topic: line(raw?.topic, 40),
    tags: tags.slice(0, LIMITS.tags),
    ...(image && { image, ...(imageAlt && { imageAlt }) }),
    body: list(raw?.body).slice(0, LIMITS.blocks).flatMap(tidyBlock).slice(0, LIMITS.blocks),
  }
}

export const isUpload = (id) => /^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(id)

// What is still missing. A draft only needs a title; publishing needs everything.
export function findProblems(blog, topics, publishing) {
  const errors = {}
  if (!blog.title) errors.title = 'Give the blog a title.'
  if (!publishing) return errors
  if (!blog.dek) errors.dek = 'Write one or two sentences about the blog.'
  if (!blog.author) errors.author = 'Add who wrote it.'
  if (!topics.some((t) => t.id === blog.topic)) errors.topic = 'Choose a topic.'
  if (blog.image && isUpload(blog.image) && !blog.imageAlt) errors.imageAlt = 'Describe the cover picture.'
  if (!blog.body.some((b) => b.type !== 'heading' && b.type !== 'image')) errors.body = 'Write something in the blog before publishing.'
  else if (blog.body.some((b) => b.type === 'image' && isUpload(b.media) && !b.alt)) errors.body = 'Describe every picture, for people who cannot see it.'
  else if (blog.body.some((b) => b.type === 'qa' && !(b.q && b.a))) errors.body = 'Every question needs an answer.'
  return errors
}

export function readingMinutes(body) {
  const words = body.flatMap((b) => [b.text, b.q, b.a, ...(b.items ?? [])]).filter(Boolean).join(' ').split(/\s+/).filter(Boolean)
  return Math.max(1, Math.round(words.length / 200))
}

// Tidying cuts what is too long, so the writer is told first. `body` is the untidied text.
export function findTooLong(body) {
  const { blocks, text, short } = LIMITS
  const used = body.filter((b) => tidyBlock(b).length).length
  if (used > blocks) return `This blog has ${used} parts and the most is ${blocks}. Join some paragraphs, or make two blogs.`
  const over = (b) => {
    if (b.type === 'heading') return b.text.length > short
    return [b.type === 'qa' ? b.a : b.text, b.code, ...(b.items ?? [])].some((t) => t?.length > text) || [b.q, b.cite, b.caption].some((t) => t?.length > short)
  }
  const long = body.find(over)
  return long ? `One part is too long: “${(long.text || long.q || long.code || long.items?.[0] || '').slice(0, 40)}…”. Split it in two.` : ''
}

export const slugOf = (title) =>
  title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/, '') || 'blog'
