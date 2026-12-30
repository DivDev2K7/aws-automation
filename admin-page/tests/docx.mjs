// A tiny Word writer, for tests only: just enough to make any document we want to try.
import { createRequire } from 'node:module'

const need = createRequire(import.meta.url)
const JSZip = createRequire(need.resolve('mammoth'))('jszip')
const x = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const NS = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${R}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"`

export const run = (text, { bold, italic, font } = {}) => `<w:r><w:rPr>${font ? `<w:rFonts w:ascii="${font}"/>` : ''}${bold ? '<w:b/>' : ''}${italic ? '<w:i/>' : ''}</w:rPr><w:t xml:space="preserve">${x(text)}</w:t></w:r>`
export const br = '<w:r><w:br/></w:r>'
export const link = (text, id = 'rGood') => `<w:hyperlink r:id="${id}">${run(text)}</w:hyperlink>`
export const image = (alt = '', id = 'rImg') => `<w:r><w:drawing><wp:inline><wp:docPr id="1" name="p" descr="${x(alt)}"/><a:graphic><a:graphicData uri="p"><pic:pic><pic:blipFill><a:blip r:embed="${id}"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`
export const footnote = '<w:r><w:footnoteReference w:id="2"/></w:r>'
export const textBox = (text) => `<w:r><mc:AlternateContent><mc:Choice Requires="wps"/><mc:Fallback><w:pict><v:shape><v:textbox><w:txbxContent>${p(text)}</w:txbxContent></v:textbox></v:shape></w:pict></mc:Fallback></mc:AlternateContent></w:r>`
export const equation = '<m:oMath><m:r><m:t>x=1</m:t></m:r></m:oMath>'
// p('words'), p([run('a'), link('b')], { style: 'Heading1', list: 1, level: 0 }); list 1 is numbered and 2 is bullets.
export const p = (content, { style, list, level = 0 } = {}) =>
  `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${list ? `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${list}"/></w:numPr>` : ''}</w:pPr>${Array.isArray(content) ? content.join('') : run(content)}</w:p>`
export const table = (...rows) => `<w:tbl>${rows.map((r) => `<w:tr>${r.map((c) => `<w:tc>${c.startsWith('<w:') ? c : p(c)}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>`

const STYLES = { Title: 'Title', Subtitle: 'Subtitle', Heading1: 'heading 1', Heading2: 'heading 2', Heading3: 'heading 3', Caption: 'caption', Quote: 'Quote', TOC1: 'toc 1' }
export async function docx(body, { picture = Buffer.from('not a picture'), broken = Buffer.from('not a picture') } = {}) {
  const zip = new JSZip()
  const rel = (id, type, target, more = '') => `<Relationship Id="${id}" Type="${R}/${type}" Target="${target}"${more}/>`
  const rels = (list) => `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.join('')}</Relationships>`
  const away = ' TargetMode="External"'
  zip.file('[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="webp" ContentType="image/webp"/><Default Extension="emf" ContentType="image/x-emf"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
  zip.file('_rels/.rels', rels([rel('r1', 'officeDocument', 'word/document.xml')]))
  zip.file('word/_rels/document.xml.rels', rels([rel('rImg', 'image', 'media/i.webp'), rel('rOdd', 'image', 'media/o.emf'), rel('rS', 'styles', 'styles.xml'), rel('rN', 'numbering', 'numbering.xml'), rel('rF', 'footnotes', 'footnotes.xml'), rel('rGood', 'hyperlink', 'https://example.com/a(b)', away), rel('rBad', 'hyperlink', 'javascript:alert(1)', away)]))
  zip.file('word/styles.xml', `<w:styles ${NS}>${Object.entries(STYLES).map(([id, name]) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/></w:style>`).join('')}</w:styles>`)
  zip.file('word/numbering.xml', `<w:numbering ${NS}>${['decimal', 'bullet'].map((f, i) => `<w:abstractNum w:abstractNumId="${i + 1}">${[0, 1].map((l) => `<w:lvl w:ilvl="${l}"><w:numFmt w:val="${f}"/></w:lvl>`).join('')}</w:abstractNum>`).join('')}${[1, 2].map((i) => `<w:num w:numId="${i}"><w:abstractNumId w:val="${i}"/></w:num>`).join('')}</w:numbering>`)
  zip.file('word/footnotes.xml', `<w:footnotes ${NS}><w:footnote w:id="2">${p('From the AWS docs.')}</w:footnote></w:footnotes>`)
  zip.file('word/document.xml', `<w:document ${NS}><w:body>${body.join('')}</w:body></w:document>`)
  zip.file('word/media/i.webp', picture)
  zip.file('word/media/o.emf', broken)
  return zip.generateAsync({ type: 'nodebuffer' })
}
