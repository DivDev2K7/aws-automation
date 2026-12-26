// Checks questions typed in or imported from a spreadsheet. The database repeats these checks (supabase/schema.sql).
import { DIFFICULTIES, sameText } from './generator.js'

export const DEFAULT_MARKS = { easy: 5, medium: 10, hard: 15 }
export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']
export const MAX_ROWS = 1000

const clean = (value) => String(value ?? '').trim()

// `answer` is the position of the right option in `options`, blanks included. Returns a tidy question, or what is wrong.
export function checkQuestion({ topic, difficulty, text, options, answer, marks }) {
  const errors = {}
  const filled = options.map(clean)
  const kept = filled.filter(Boolean)
  const question = {
    topic: clean(topic).replace(/\s+/g, ' '),
    difficulty: clean(difficulty).toLowerCase(),
    text: clean(text),
    options: kept,
    answer: filled[answer] ? filled.slice(0, answer).filter(Boolean).length : -1,
    marks: clean(marks) === '' ? DEFAULT_MARKS[clean(difficulty).toLowerCase()] : /^\d{1,3}$/.test(clean(marks)) ? Number(marks) : NaN,
  }
  if (!question.topic || question.topic.length > 60) errors.topic = 'Add a topic of up to 60 characters.'
  if (!DIFFICULTIES.includes(question.difficulty)) errors.difficulty = 'Difficulty must be easy, medium or hard.'
  if (!question.text || question.text.length > 500) errors.text = 'Add a question of up to 500 characters.'
  if (kept.length < 2 || kept.length > 6) errors.options = 'Add 2 to 6 options.'
  else if (new Set(kept.map((o) => o.toLowerCase())).size < kept.length) errors.options = 'Two options are the same.'
  if (question.answer < 0) errors.answer = 'Choose which option is correct.'
  if (!errors.difficulty && !(question.marks >= 1 && question.marks <= 100)) errors.marks = 'Marks must be 1 to 100.'
  return { question, errors }
}

// Reads CSV text from Excel or Google Sheets: quotes, line breaks inside cells, and comma, semicolon or tab separators.
export function parseCsv(source) {
  const text = source.replace(/^\uFEFF/, '')
  const header = text.split(/\r?\n/, 1)[0]
  const separator = [',', ';', '\t'].reduce((a, b) => (header.split(b).length > header.split(a).length ? b : a))
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  const endRow = () => {
    row.push(cell)
    rows.push(row)
    row = []
    cell = ''
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (text[i + 1] === '"') cell += text[++i]
      else quoted = false
    } else if (c === '"' && cell === '') quoted = true
    else if (c === separator) {
      row.push(cell)
      cell = ''
    } else if (c === '\n') endRow()
    else if (c !== '\r') cell += c
  }
  if (cell || row.length) endRow()
  return rows
}

export const TEMPLATE =
  'Topic,Difficulty,Question,Option A,Option B,Option C,Option D,Answer,Marks\r\n' +
  'Storage,easy,Which service stores files as objects?,Amazon EC2,Amazon S3,AWS Lambda,Amazon VPC,B,5\r\n'

// Sorts a spreadsheet into questions ready to add, repeats to skip, and rows with problems.
export function readSpreadsheet(source, bank) {
  const rows = parseCsv(source)
  const header = (rows[0] ?? []).map((h) => clean(h).toLowerCase())
  const column = (name) => header.indexOf(name)
  const required = ['topic', 'difficulty', 'question', 'option a', 'option b', 'answer']
  const missing = required.filter((name) => column(name) < 0)
  if (missing.length) return { error: `The first row is missing: ${missing.join(', ')}. Use the template.` }

  const body = rows.map((cells, i) => ({ cells, line: i + 1 })).slice(1).filter(({ cells }) => cells.some(clean))
  if (!body.length) return { error: 'The file has no questions.' }
  if (body.length > MAX_ROWS) return { error: `Import up to ${MAX_ROWS} questions at a time.` }

  const topics = new Map(bank.map((q) => [q.topic.toLowerCase(), q.topic]))
  const seen = new Set(bank.map(sameText))
  const ready = []
  const problems = []
  let repeats = 0
  for (const { cells, line } of body) {
    const get = (name) => (column(name) < 0 ? '' : clean(cells[column(name)]))
    const options = LETTERS.map((l) => get(`option ${l.toLowerCase()}`))
    const given = get('answer')
    const letter = LETTERS.indexOf(given.toUpperCase())
    // The answer is a letter, or the exact text of the right option.
    const answer = letter >= 0 ? letter : options.findIndex((o) => o && o.toLowerCase() === given.toLowerCase())
    const { question, errors } = checkQuestion({
      topic: get('topic'), difficulty: get('difficulty'), text: get('question'), options, answer, marks: get('marks'),
    })
    if (errors.answer) errors.answer = 'Answer must be the letter of a filled option, such as B.'
    const messages = Object.values(errors)
    if (messages.length) problems.push({ line, message: messages.join(' ') })
    else if (seen.has(sameText(question))) repeats++
    else {
      // "storage" and "Storage" are the same topic; the first spelling wins.
      const key = question.topic.toLowerCase()
      if (!topics.has(key)) topics.set(key, question.topic)
      ready.push({ ...question, topic: topics.get(key) })
      seen.add(sameText(question))
    }
  }
  return { ready, problems, repeats }
}

// Excel often saves CSV in an older Windows encoding instead of UTF-8.
export function decodeFile(buffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    return new TextDecoder('windows-1252').decode(buffer)
  }
}
