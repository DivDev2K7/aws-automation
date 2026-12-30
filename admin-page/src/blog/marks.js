// The marks a blog's text may hold: `code`, *italic*, **bold** and [words](https://address). Never HTML.
// The website reads them in main-website/src/journal/text.jsx; both must agree.
const MARKS = /(`[^`]+`|\*{3}[^*]+\*{3}|\*{2}[^*]+\*{2}|\*[^*]+\*|\[[^\]]{1,300}\]\((?:https?:\/\/|mailto:)[^)\s]{1,2000}\))/i
const LINK = /^\[([^\]]+)\]\(([^)\s]+)\)$/
export const isAddress = (href) => /^(https?:\/\/|mailto:)\S+$/i.test(href ?? '')

// 'a *b*' becomes [{ text: 'a ' }, { text: 'b', italic: true }].
export function readMarks(text, marks = {}) {
  return String(text ?? '').split(MARKS).flatMap((part, i) => {
    if (!part) return []
    if (i % 2 === 0) return [{ ...marks, text: part }]
    if (part[0] === '`') return [{ text: part.slice(1, -1), code: true }]
    if (part[0] === '*') {
      const stars = /^\*+/.exec(part)[0].length
      return readMarks(part.slice(stars, -stars), { ...marks, ...(stars > 1 && { bold: true }), ...(stars !== 2 && { italic: true }) })
    }
    const [, words, href] = LINK.exec(part)
    return [{ ...marks, text: words, href }]
  })
}

// The spaces around the words stay outside the marks, or the marks would not be recognised.
const around = (text, wrap) => {
  const [, before, words, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text)
  return words ? before + wrap(words) + after : text
}
const address = (href) => href.replace(/[()*\s]/g, (c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))

// The opposite of readMarks.
export function writeMarks(runs) {
  const plain = runs.filter((r) => !r.code)
  // A star that was typed must not be mistaken for a mark, so it becomes one that only looks the same.
  const single = plain.map((r) => r.text).join('').split('*').length === 2 && !plain.some((r) => r.bold || r.italic)
  const groups = []
  for (const r of runs) {
    const last = groups.at(-1)
    const kind = r.code && !r.href ? 'code' : (r.bold ? '**' : '') + (r.italic ? '*' : '')
    if (last?.kind !== kind) groups.push({ kind, runs: [{ ...r }] })
    else if (last.runs.at(-1).href === r.href) last.runs.at(-1).text += r.text
    else last.runs.push({ ...r })
  }
  return groups.map(({ kind, runs: inside }) => {
    if (kind === 'code') return around(inside.map((r) => r.text).join('').replace(/`/g, "'"), (w) => '`' + w + '`')
    const words = inside.map(({ text, href }) => {
      const safe = single ? text : text.replace(/\*/g, '\u2217')
      return isAddress(href) && text.trim().length <= 300 ? around(safe.replace(/[[\]]/g, ''), (w) => `[${w}](${address(href)})`) : safe
    }).join('')
    return kind ? around(words, (w) => kind + w + [...kind].reverse().join('')) : words
  }).join('')
}
