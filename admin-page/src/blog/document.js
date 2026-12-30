// Turns a blog's blocks into the document the writing area edits, and back. Nothing else knows both shapes.
import { readMarks, writeMarks } from './marks.js'

const inline = (text) =>
  readMarks(text).map(({ text: t, bold, italic, code, href }) => {
    const marks = [bold && { type: 'bold' }, italic && { type: 'italic' }, code && { type: 'code' }, href && { type: 'link', attrs: { href } }].filter(Boolean)
    return { type: 'text', text: t, ...(marks.length && { marks }) }
  })
const holding = (type, text, attrs) => ({ type, ...(attrs && { attrs }), content: inline(text) })
const plain = (text) => (text ? [{ type: 'text', text }] : [])

function toNodes(b) {
  switch (b.type) {
    case 'text': return String(b.text ?? '').split(/\n\s*\n/).map((t) => holding('paragraph', t.replace(/\s+/g, ' ')))
    case 'heading':
    case 'note': return [holding(b.type, b.text)]
    case 'quote': return [holding('quote', b.text, { cite: b.cite ?? '' })]
    case 'qa': return [holding('qa', b.a, { q: b.q ?? '' })]
    case 'code': return [{ type: 'codeBlock', attrs: { lang: b.lang ?? '', caption: b.caption ?? '' }, content: plain(b.code) }]
    case 'image': return [{ type: 'picture', attrs: { media: b.media, alt: b.alt ?? '', caption: b.caption ?? '' } }]
    case 'list': return b.items?.length ? [{ type: b.ordered ? 'orderedList' : 'bulletList', content: b.items.map((t) => ({ type: 'listItem', content: [holding('paragraph', t)] })) }] : []
    default: return []
  }
}
export const toDocument = (body) => {
  const content = body.flatMap(toNodes)
  return { type: 'doc', content: content.length ? content : [{ type: 'paragraph' }] }
}

const written = (node) =>
  writeMarks((node.content ?? []).map(({ text = '', marks = [] }) => {
    const has = (type) => marks.find((m) => m.type === type)
    return { text, bold: Boolean(has('bold')), italic: Boolean(has('italic')), code: Boolean(has('code')), href: has('link')?.attrs.href }
  }))

function toBlock(node) {
  const { attrs = {}, content = [] } = node
  switch (node.type) {
    case 'paragraph': return { type: 'text', text: written(node) }
    case 'heading':
    case 'note': return { type: node.type, text: written(node) }
    case 'quote': return { type: 'quote', text: written(node), cite: attrs.cite }
    case 'qa': return { type: 'qa', q: attrs.q, a: written(node) }
    case 'codeBlock': return { type: 'code', lang: attrs.lang, code: content.map((t) => t.text).join(''), caption: attrs.caption }
    case 'picture': return { type: 'image', media: attrs.media, alt: attrs.alt, caption: attrs.caption }
    case 'bulletList':
    case 'orderedList': return { type: 'list', items: content.map((item) => (item.content ?? []).map(written).join(' ')), ordered: node.type === 'orderedList' }
    default: return null
  }
}
export const toBody = (doc) => (doc.content ?? []).map(toBlock).filter(Boolean)
