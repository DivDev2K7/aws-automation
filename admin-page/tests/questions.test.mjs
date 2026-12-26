import test from 'node:test'
import assert from 'node:assert/strict'
import { TEMPLATE, checkQuestion, decodeFile, parseCsv, readSpreadsheet } from '../src/quiz/questions.js'
import { SAMPLE_QUESTIONS } from '../src/quiz/sample-questions.js'

const HEAD = 'Topic,Difficulty,Question,Option A,Option B,Option C,Option D,Answer,Marks\n'

test('all sample questions pass the checks unchanged', () => {
  for (const { id, ...q } of SAMPLE_QUESTIONS) assert.deepEqual(checkQuestion(q), { question: q, errors: {} }, id)
})

test('blank options are dropped and the answer still points at the right one', () => {
  const { question, errors } = checkQuestion({ topic: 'T', difficulty: 'Easy', text: 'Q', options: ['', 'x', ' ', 'y'], answer: 3, marks: '' })
  assert.deepEqual(errors, {})
  assert.deepEqual([question.options, question.answer, question.marks], [['x', 'y'], 1, 5])
})

test('every mistake is reported', () => {
  const { errors } = checkQuestion({ topic: '', difficulty: 'tricky', text: '', options: ['a'], answer: 2, marks: '0' })
  assert.deepEqual(Object.keys(errors), ['topic', 'difficulty', 'text', 'options', 'answer'])
  assert.ok(checkQuestion({ topic: 'T', difficulty: 'easy', text: 'Q', options: ['a', 'A'], answer: 0, marks: '101' }).errors.options)
})

test('CSV: quotes, commas, line breaks, separators and byte-order mark', () => {
  assert.deepEqual(parseCsv('\uFEFFa,b\r\n"x, ""y""","1\n2"\r\n'), [['a', 'b'], ['x, "y"', '1\n2']])
  assert.deepEqual(parseCsv('a;b\n1,5;2'), [['a', 'b'], ['1,5', '2']])
  assert.deepEqual(parseCsv('a\tb\n1\t'), [['a', 'b'], ['1', '']])
})

test('the template imports as it is', () => {
  const { ready, problems, repeats } = readSpreadsheet(TEMPLATE, [])
  assert.deepEqual([ready.length, problems, repeats], [1, [], 0])
  assert.equal(ready[0].options[ready[0].answer], 'Amazon S3')
})

test('good rows, repeats and bad rows are separated, with spreadsheet row numbers', () => {
  const bank = [{ topic: 'Storage', text: 'Old question?' }]
  const result = readSpreadsheet(
    HEAD +
      'storage,HARD,New?,a,b,,,b,\n' +
      'Storage,easy, old   QUESTION? ,a,b,,,A,5\n' +
      '\n,,,,,,,,\n' +
      'Storage,easy,new?,a,b,,,A,5\n' +
      'Storage,easy,No answer,a,b,,,C,5\n' +
      'Storage,easy,By text,10,20,30,,20,5\n',
    bank
  )
  assert.equal(result.repeats, 2)
  assert.deepEqual(result.ready.map((q) => [q.topic, q.text, q.difficulty, q.answer, q.marks]), [['Storage', 'New?', 'hard', 1, 15], ['Storage', 'By text', 'easy', 1, 5]])
  assert.deepEqual(result.problems, [{ line: 7, message: 'Answer must be the letter of a filled option, such as B.' }])
})

test('unusable files say why', () => {
  assert.match(readSpreadsheet('name,age\nx,1', []).error, /missing: topic/)
  assert.match(readSpreadsheet('', []).error, /missing/)
  assert.match(readSpreadsheet(HEAD, []).error, /no questions/)
  assert.match(readSpreadsheet(HEAD + 'a,easy,q,1,2,,,A,5\n'.repeat(1001), []).error, /up to 1000/)
})

test('files saved by older Excel are read correctly', () => {
  assert.equal(decodeFile(new Uint8Array([0x63, 0x61, 0x66, 0xe9])), 'café')
  assert.equal(decodeFile(new TextEncoder().encode('café ✓')), 'café ✓')
})
