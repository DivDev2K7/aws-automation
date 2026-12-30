import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { LIMITS, findTooLong, tidyBlog } from '../src/blog/content.js'
import { toBody, toDocument } from '../src/blog/document.js'
import { readMarks, writeMarks } from '../src/blog/marks.js'
import { loadWord, readWord } from '../src/blog/word.js'
import { br, docx, equation, footnote, image, link, p, run, table, textBox } from './docx.mjs'

const read = async (...body) => readWord({ buffer: await docx(body) }, 'My_first-blog.docx')
const tidy = (body) => tidyBlog({ body }).body

test('marks: read and written back the same, and never mistaken for typed stars', () => {
  for (const t of ['plain', 'a *b* c', '**b** and ***both***', '**b [w](https://a.b/c) d**', '`a*b` *c*', '**a***b*', '5 * 3', 'say `npm i`'])
    assert.equal(writeMarks(readMarks(t)), t)
  assert.deepEqual(readMarks('***x***'), [{ text: 'x', bold: true, italic: true }])
  assert.equal(writeMarks([{ text: '2 * 3 * 4' }]), '2 ∗ 3 ∗ 4')
  assert.equal(writeMarks([{ text: ' bold ', bold: true }, { text: 'x' }]), ' **bold** x')
  assert.equal(writeMarks([{ text: 'x', href: 'javascript:alert(1)' }]), 'x')
  assert.equal(writeMarks([{ text: 'a [b]', href: 'https://a.b/(c)' }]), '[a b](https://a.b/%28c%29)')
})

test('every built-in story survives being opened in the editor', () => {
  const folder = new URL('../../main-website/public/journal-data/stories/', import.meta.url)
  const files = readdirSync(folder)
  assert.ok(files.length >= 12)
  for (const f of files) {
    const { body } = tidyBlog(JSON.parse(readFileSync(new URL(f, folder))))
    assert.deepEqual(tidy(toBody(toDocument(body))), body, f)
  }
  const all = [{ type: 'qa', q: 'Q *x*', a: 'A' }, { type: 'code', lang: 'js', code: 'a\n\n  b', caption: 'c' }, { type: 'quote', text: 'q', cite: 'me' }, { type: 'note', text: 'n' }, { type: 'list', items: ['a', '**b**'], ordered: true }]
  assert.deepEqual(tidy(toBody(toDocument(all))), all)
  assert.deepEqual(tidy(toBody(toDocument([]))), [])
})

test('an ordinary Word file: every kind of content arrives in order', async () => {
  const { meta, body, notes } = await read(
    p('My day', { style: 'Title' }), p('A short summary', { style: 'Subtitle' }),
    p([run('Hello '), run('bold', { bold: true }), run(' and '), run('both', { bold: true, italic: true }), run(' '), link('a link'), run(' '), link('bad', 'rBad'), run(' run '), run('npm i', { font: 'Consolas' })]),
    p('Part one', { style: 'Heading1' }), p('Smaller', { style: 'Heading3' }), p([run('Looks like a heading', { bold: true })]), p([run('Not a heading, a bold sentence.', { bold: true })]),
    p('one', { list: 1 }), p('two', { list: 1 }), p('inside', { list: 1, level: 1 }), p('dot', { list: 2 }), p('• typed dot'),
    p([run('before'), image('A cat. Description automatically generated'), run('after')]), p([image()]), p('Figure 1', { style: 'Caption' }),
    p('Be kind — Asha', { style: 'Quote' }), p([run('line one'), br, run('line two')]),
    p([run('if x:', { font: 'Courier New' })]), p([run('  go(“now”)', { font: 'Courier New' })]),
    p('Q: Why?'), p('A: Because.'), p('Note: mind the bill'), p('Contents 1', { style: 'TOC1' }), p(''),
    table(['Name', 'Marks'], ['Asha', '9'], ['Ravi', '8']), table([p('In a layout box')]),
    p([run('Fact'), footnote]), p([run('Side'), textBox('floating words')])
  )
  assert.deepEqual(meta, { title: 'My day', dek: 'A short summary', author: '', topic: '', tags: '', cover: null })
  assert.deepEqual(body.map(({ image: picture, ...b }) => (picture ? { ...b, picture: true } : b)), [
    { type: 'text', text: 'Hello **bold** and ***both*** [a link](https://example.com/a%28b%29) bad run `npm i`' },
    { type: 'heading', text: 'Part one' }, { type: 'heading', text: 'Smaller' }, { type: 'heading', text: 'Looks like a heading' }, { type: 'text', text: '**Not a heading, a bold sentence.**' },
    { type: 'list', items: ['one', 'two', 'inside'], ordered: true }, { type: 'list', items: ['dot', 'typed dot'], ordered: false },
    { type: 'text', text: 'before' }, { type: 'image', alt: 'A cat.', caption: '', picture: true }, { type: 'text', text: 'after' }, { type: 'image', alt: '', caption: 'Figure 1', picture: true },
    { type: 'quote', text: 'Be kind', cite: 'Asha' }, { type: 'text', text: 'line one' }, { type: 'text', text: 'line two' },
    { type: 'code', lang: '', caption: '', code: 'if x:\n  go("now")' },
    { type: 'qa', q: 'Why?', a: 'Because.' }, { type: 'note', text: 'mind the bill' },
    { type: 'list', items: ['Name: Asha; Marks: 9', 'Name: Ravi; Marks: 8'] }, { type: 'text', text: 'In a layout box' },
    { type: 'text', text: 'Fact[1]' }, { type: 'text', text: 'Side' }, { type: 'text', text: 'floating words' },
    { type: 'heading', text: 'Notes' }, { type: 'list', items: ['From the AWS docs.'], ordered: true },
  ])
  assert.deepEqual(notes.map((n) => n.split(' ').slice(0, 5).join(' ')), ['A table was turned into', 'A list inside a list'])
})

test('the title: a first Heading 1, or else the name of the file', async () => {
  let r = await read(p('Top', { style: 'Heading1' }), p('x'), p('Next', { style: 'Heading1' }))
  assert.deepEqual([r.meta.title, r.body.map((b) => b.type)], ['Top', ['text', 'heading']])
  r = await read(p('Just words.'), p('Q: Alone?'))
  assert.deepEqual([r.meta.title, r.body[1]], ['My first blog', { type: 'text', text: 'Q: Alone?' }])
  assert.match((await read(p([run('x'), equation]))).notes.join(), /Equations/)
})

test('the club form fills in the details, and its instructions are left out', async () => {
  const file = (name) => ({ path: fileURLToPath(new URL('../../main-website/docs/journal/' + name, import.meta.url)) })
  const { meta, body, notes } = await readWord(file('Sample.docx'), 'Sample.docx')
  assert.deepEqual({ ...meta, cover: meta.cover.alt }, { title: 'A plain blog, start to finish', dek: 'Most blogs look like this one: a title, a picture and about 300 words.', author: 'Meera N.', topic: 'Campus', tags: 'writing, getting started', cover: 'An orange staircase with a white paper plane flying off the top step.' })
  assert.ok(!/HOW TO|\[The line|\[These use/.test(JSON.stringify(body)))
  assert.match(JSON.stringify(body), /\*italics\*.*\[AWS documentation\]\(https:\/\/docs\.aws\.amazon\.com\/\).*`npm start`/)
  assert.match(notes[0], /holds 6 blogs/)
  const empty = await readWord(file('Empty form.docx'), 'Empty form.docx')
  assert.deepEqual([empty.body, Object.values(empty.meta).filter(Boolean)], [[], []])
})

test('pictures: stored ones stay in place, unreadable ones are reported, no connection stops it', async () => {
  const file = new File([await docx([p([image('One')]), p('text'), p([image('Two', 'rOdd')])])], 'a.docx')
  const upload = async (blob) => { if (blob.type === 'image/x-emf') throw Object.assign(new Error('no'), { unreadable: true }); return 'id-1' }
  const { body, notes } = await loadWord(file, { upload })
  assert.deepEqual(body, [{ type: 'image', alt: 'One', caption: '', media: 'id-1' }, { type: 'text', text: 'text' }])
  assert.match(notes[0], /^One picture could not be read/)
  await assert.rejects(loadWord(file, { upload: async () => { throw new Error('Could not reach the server.') } }), /reach the server/)
})

test('files that are not .docx are refused with a reason', async () => {
  const load = (bytes) => loadWord(new File([bytes], 'a.docx'), {})
  await assert.rejects(load(Buffer.from('d0cf11e0a1b11ae1', 'hex')), /old or locked/)
  await assert.rejects(load('%PDF-1.7'), /not a Word file/)
  await assert.rejects(load(''), /not a Word file/)
  await assert.rejects(load(Buffer.from('504b0304ffff', 'hex')), /could not be read/)
})

test('text over the limits is noticed instead of being cut', () => {
  assert.equal(findTooLong([{ type: 'text', text: 'fine' }]), '')
  assert.match(findTooLong(Array.from({ length: LIMITS.blocks + 1 }, () => ({ type: 'text', text: 'x' }))), /201 parts/)
  assert.match(findTooLong([{ type: 'text', text: 'x'.repeat(LIMITS.text + 1) }]), /too long/)
})
