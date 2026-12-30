// Reads a Word file (.docx) into the parts of a blog. It runs in the browser; the file itself is never sent anywhere.
// Any document works. The club's own form (main-website/docs/journal/Empty form.docx) also fills in the name, topic and so on.
import { LIMITS } from './content.js'
import { writeMarks } from './marks.js'

const MONO = /courier|consolas|mono|menlo|cascadia|lucida console|source code/i
const tidy = (s) => s.replace(/\s+/g, ' ').trim()
const straight = (s) => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\u00a0/g, ' ')
const all = (node, type) => (node.type === type ? [node] : (node.children ?? []).flatMap((c) => all(c, type)))

// A paragraph as pieces in reading order: { runs }, { image } or { box } (a text box floating beside it).
function pieces(paragraph, notes) {
  const found = []
  const add = (run) => {
    if (!found.at(-1)?.runs) found.push({ runs: [] })
    found.at(-1).runs.push(run)
  }
  const walk = (node, marks) => {
    if (node.type === 'text') add({ ...marks, text: node.value })
    else if (node.type === 'tab') add({ ...marks, text: '\t' })
    else if (node.type === 'break') node.breakType === 'line' && add({ ...marks, text: '\n' })
    else if (node.type === 'noteReference') add({ text: `[${notes.push(node)}]` })
    else if (node.type === 'image') found.push({ image: node })
    else if (node.type === 'paragraph' || node.type === 'table') found.push({ box: node })
    else {
      const next = node.type === 'run'
        ? { ...marks, bold: node.isBold || marks.bold, italic: node.isItalic || marks.italic, code: MONO.test(node.font ?? '') }
        : node.type === 'hyperlink' ? { ...marks, href: node.href } : marks
      for (const child of node.children ?? []) walk(child, next)
    }
  }
  for (const child of paragraph.children) walk(child, {})
  return found
}
const said = (runs) => runs.map((r) => r.text).join('')
const plainText = (node) => tidy(all(node, 'paragraph').map((p) => said(pieces(p, []).flatMap((x) => x.runs ?? []))).join(' '))
const richText = (runs) => tidy(writeMarks(runs))
const without = (runs, count) => runs.flatMap((r) => {
  const text = r.text.slice(count)
  count = Math.max(0, count - r.text.length)
  return text ? [{ ...r, text }] : []
})
function linesOf(runs) {
  const lines = [[]]
  for (const r of runs) r.text.split('\n').forEach((text, i) => {
    if (i) lines.push([])
    if (text) lines.at(-1).push({ ...r, text })
  })
  return lines.filter((l) => said(l).trim())
}

const altOf = (image) => {
  const text = tidy((image.altText ?? '').replace(/(AI-generated content may be incorrect\.?|Description automatically generated.*)/gi, ''))
  // Word sometimes stores the file's name here, which describes nothing.
  return /^[\w-]+\.(png|jpe?g|gif|webp)$/i.test(text) ? '' : text
}
const picture = (image, alt, caption = '') => ({ type: 'image', image, alt: alt || altOf(image), caption })

// The club's form is made of two-column tables with a name in the first row.
const FORM = { BLOG: 'blog', STORY: 'blog', PICTURE: 'picture', CODE: 'code', 'BIG NUMBER': 'number', COVER: 'cover', ISSUE: 'cover', LETTER: 'cover' }
const isPrompt = (text) => /^\[[^\]]*\]$/.test(text)
function formBox(table) {
  const rows = all(table, 'tableRow').map((r) => r.children)
  const head = rows[0]?.length === 1 ? plainText(rows[0][0]).toUpperCase() : ''
  if (/^HOW TO\b/.test(head)) return { kind: 'help' }
  const kind = FORM[head.replace(/ \(.*$/, '')]
  if (!kind) return null
  const fields = {}
  for (const [name, value] of rows.slice(1)) {
    if (!value) continue
    const label = plainText(name).toLowerCase().replace(/\s*\(.*$/, '').replace(/:$/, '')
    const text = plainText(value)
    fields[label] = { text: isPrompt(text) ? '' : text, node: value, image: all(value, 'image')[0] }
  }
  return { kind, of: (...labels) => labels.map((l) => fields[l]).find(Boolean) ?? { text: '' } }
}

const styleOf = (p) => (p.styleName ?? '').toLowerCase()
const headingOf = (p) => Number(/^heading (\d)/.exec(styleOf(p))?.[1] ?? 0)

// `document` is what mammoth understood of the file. Returns { meta, body, notes }; pictures in it are not uploaded yet.
export function understand(document, fileName = '') {
  const meta = { title: '', dek: '', author: '', topic: '', tags: '', cover: null }
  const body = []
  const notes = []
  const footnotes = []
  const lost = { table: 0, nested: false, number: false }
  let children = document.children

  // A club form: take the first blog that somebody filled in, and leave out the instructions around it.
  const isForm = children.some((c) => c.type === 'table' && formBox(c)?.kind === 'blog')
  if (isForm) {
    const starts = children.flatMap((c, i) => (c.type === 'paragraph' && headingOf(c) === 1 && plainText(c) ? [i] : []))
    const parts = starts.map((from, n) => children.slice(from, starts[n + 1])).filter((part) => !/^for the editor/i.test(plainText(part[0])))
    const blogs = parts.filter((part) => part.some((c) => c.type === 'table' && formBox(c)?.kind === 'blog'))
    const filled = blogs.filter((part) => !isPrompt(plainText(part[0])))
    children = filled[0] ?? blogs[0] ?? children
    if (filled.length > 1) notes.push(`This file holds ${filled.length} blogs. Only the first was loaded; put the others in files of their own.`)
  }

  const push = (block) => {
    const last = body.at(-1)
    if (block.type === 'list' && last?.type === 'list' && Boolean(last.ordered) === Boolean(block.ordered) && last.open) last.items.push(...block.items)
    else if (block.type === 'code' && last?.type === 'code' && last.open) last.code += '\n' + block.code
    else body.push(block)
  }
  const close = () => { if (body.length) body.at(-1).open = false }

  function readTable(table) {
    const box = isForm && formBox(table)
    if (box) {
      close()
      if (box.kind === 'blog') {
        meta.author = box.of('your name', 'author').text
        meta.topic = box.of('topic').text
        meta.dek = box.of('one-line summary', 'summary').text
        meta.tags = box.of('tags').text
        const { image } = box.of('picture', 'lead picture')
        if (image) meta.cover = picture(image, box.of('what the picture shows', 'picture description').text)
      } else if (box.kind === 'picture') {
        const { image } = box.of('picture')
        if (image) body.push(picture(image, box.of('what the picture shows', 'description', 'picture description').text, box.of('caption', 'picture caption').text))
      } else if (box.kind === 'code') {
        const { node, text } = box.of('code')
        if (text) body.push({ type: 'code', lang: box.of('language').text, caption: box.of('caption').text, code: straight(all(node, 'paragraph').map((p) => said(pieces(p, []).flatMap((x) => x.runs ?? []))).join('\n')) })
      } else if (box.kind === 'number') lost.number = true
      return
    }
    const rows = table.children.filter((r) => r.type === 'tableRow').map((r) => r.children)
    // A table of one column or one row only places things on the page, so its contents are read as usual.
    if (rows.length < 2 || Math.max(...rows.map((r) => r.length)) < 2) {
      for (const cell of rows.flat()) cell.children.forEach(read)
      return
    }
    lost.table++
    const names = rows[0].map(plainText)
    const items = rows.slice(1).map((row) => row.map((cell, i) => [names[i], plainText(cell)]).filter(([, text]) => text).map(([name, text]) => (name ? `${name}: ${text}` : text)).join('; ')).filter(Boolean)
    close()
    if (items.length) body.push({ type: 'list', items: items.map((t) => writeMarks([{ text: t }])) })
    for (const image of all(table, 'image')) body.push(picture(image))
  }

  function readParagraph(p) {
    const style = styleOf(p)
    if (/^toc\b|^table of contents/.test(style)) return
    for (const piece of pieces(p, footnotes)) {
      if (piece.box) read(piece.box)
      else if (piece.image) {
        close()
        body.push(picture(piece.image))
      } else readRuns(p, style, piece.runs)
    }
  }
  function readRuns(p, style, runs) {
    const text = tidy(said(runs))
    if (!text) {
      if (body.at(-1)?.type !== 'code') close()
      return
    }
    if (isForm && isPrompt(text)) return
    const level = headingOf(p)
    if (/^title$/.test(style) && !meta.title) return void (meta.title = text)
    if (/^subtitle$/.test(style) && !meta.dek && !body.length) return void (meta.dek = text)
    if (level === 1 && !meta.title && !body.some((b) => b.type !== 'image')) return void (meta.title = text)
    if (/caption/.test(style) && body.at(-1)?.type === 'image') return void (body.at(-1).caption = richText(runs))
    if (/code|preformatted/.test(style) || runs.every((r) => r.code || !r.text.trim())) return push({ type: 'code', lang: '', caption: '', code: straight(said(runs)).trimEnd(), open: true })

    if (p.numbering) {
      if (Number(p.numbering.level) > 0) lost.nested = true
      return push({ type: 'list', items: [richText(runs)], ordered: p.numbering.isOrdered, open: true })
    }
    const bullet = /^\s*[•▪●◦‣·]\s*/.exec(said(runs))
    if (bullet) return push({ type: 'list', items: [richText(without(runs, bullet[0].length))], ordered: false, open: true })
    close()
    // People often make a heading by pressing Bold.
    const bold = runs.every((r) => r.bold || !r.text.trim())
    if ((level || (bold && text.length <= 80 && !/[.,;:!]$/.test(text))) && text.length <= LIMITS.short) return body.push({ type: 'heading', text: richText(runs.map((r) => ({ ...r, bold: false }))) })

    const label = /^\s*(quote|note|q|a)\s*:\s*/i.exec(said(runs))
    const kind = label?.[1].toLowerCase()
    const rest = label ? richText(without(runs, label[0].length)) : ''
    const last = body.at(-1)
    if (kind === 'q' && rest) return body.push({ type: 'qa', q: rest, a: '', open: true })
    if (kind === 'a' && last?.type === 'qa' && !last.a) return void (last.a = rest)
    if (kind === 'note' && rest) return body.push({ type: 'note', text: rest })
    if (kind === 'quote' || /quote/.test(style)) {
      const quote = richText((kind === 'quote' ? without(runs, label[0].length) : runs).map((r) => ({ ...r, italic: false })))
      const [, words, cite = ''] = /^(.*?)(?:\s+[—–]\s*([^—–]{2,60}))?$/s.exec(quote)
      return body.push({ type: 'quote', text: words.replace(/^[“"]|[”"]$/g, ''), cite })
    }
    for (const line of linesOf(runs)) body.push({ type: 'text', text: richText(line) })
  }
  const read = (node) => (node.type === 'table' ? readTable(node) : node.type === 'paragraph' ? readParagraph(node) : undefined)
  children.forEach(read)

  if (footnotes.length) {
    const items = footnotes.map((n) => tidy((document.notes?.resolve(n)?.body ?? []).map(plainText).join(' '))).map((t) => writeMarks([{ text: t || '-' }]))
    body.push({ type: 'heading', text: 'Notes' }, { type: 'list', items, ordered: true })
  }
  // A question without an answer was only a line starting with "Q:".
  const finished = body.map(({ open, ...b }) => (b.type === 'qa' && !b.a ? { type: 'text', text: 'Q: ' + b.q } : b))
  if (!meta.title && !isForm) meta.title = tidy(fileName.replace(/\.docx$/i, '').replace(/[_-]+/g, ' '))
  if (lost.table) notes.push(`${lost.table === 1 ? 'A table was' : `${lost.table} tables were`} turned into a list, because the website cannot show tables.`)
  if (lost.nested) notes.push('A list inside a list was made into one list.')
  if (lost.number) notes.push('The BIG NUMBER box was left out. It only works in the magazine.')
  return { meta, body: finished, notes }
}

const NOT_WORD = 'This is not a Word file. Choose a file that ends in .docx.'
const OLD = 'This is an old or locked Word file. Open it in Word, remove any password, then choose Save As and “Word Document (.docx)”.'
const BROKEN = 'This Word file could not be read. Open it in Word, save it again as .docx, and try once more.'

// mammoth wants `arrayBuffer` in the browser, and `buffer` or `path` in Node, where the tests run.
export async function readWord(source, fileName) {
  const { default: mammoth } = await import('mammoth')
  let document
  const { messages } = await mammoth.convertToHtml(source, {
    transformDocument: (d) => (document = d),
    convertImage: mammoth.images.imgElement(async () => ({ src: '' })),
  }).catch(() => { throw new Error(BROKEN) })
  const result = understand(document, fileName)
  if (messages.some((m) => /oMath/.test(m.message))) result.notes.push('Equations could not be read. Add them as pictures.')
  return result
}

// Reads the file and stores its pictures. `upload` returns the id of a stored picture.
export async function loadWord(file, { upload, onProgress = () => {} }) {
  if (file.size > 60 * 1024 * 1024) throw new Error('This file is over 60 MB. Make its pictures smaller in Word first.')
  const arrayBuffer = await file.arrayBuffer()
  const start = [...new Uint8Array(arrayBuffer.slice(0, 4))].map((n) => n.toString(16).padStart(2, '0')).join('')
  if (start === 'd0cf11e0') throw new Error(OLD)
  if (start !== '504b0304') throw new Error(NOT_WORD)
  const { meta, body, notes } = await readWord({ arrayBuffer, buffer: arrayBuffer }, file.name)
  const pictures = [meta.cover, ...body.filter((b) => b.type === 'image')].filter(Boolean)
  const waiting = [...pictures]
  let done = 0
  let failed = 0
  let offline = null
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (waiting.length && !offline) {
      const p = waiting.shift()
      onProgress(++done, pictures.length)
      try {
        p.media = await upload(new Blob([await p.image.readAsArrayBuffer()], { type: p.image.contentType }))
      } catch (error) {
        if (error.unreadable) failed++
        else offline = error
      }
    }
  }))
  if (offline) throw offline
  if (failed) notes.push(`${failed === 1 ? 'One picture' : `${failed} pictures`} could not be read and ${failed === 1 ? 'was' : 'were'} left out. Add ${failed === 1 ? 'it' : 'them'} again as JPG or PNG.`)
  const { cover, ...rest } = meta
  return {
    meta: { ...rest, ...(cover?.media && { image: cover.media, imageAlt: cover.alt }) },
    body: body.filter((b) => b.type !== 'image' || b.media).map(({ image, ...b }) => b),
    notes,
  }
}
