import test from 'node:test'
import assert from 'node:assert/strict'
import { DIFFICULTIES, countAvailable, findReplacement, findShortages, generateQuiz, totalMarks } from '../src/quiz/generator.js'
import { SAMPLE_QUESTIONS as BANK } from '../src/quiz/sample-questions.js'

const TOPICS = [...new Set(BANK.map((q) => q.topic))]
const CLOUD_COMBAT = { topics: TOPICS, counts: { easy: 5, medium: 5, hard: 3 } }
const count = (quiz, key, value) => quiz.filter((q) => q[key] === value).length

test('every sample question is complete, and no wording repeats', () => {
  for (const q of BANK) {
    assert.ok(DIFFICULTIES.includes(q.difficulty) && q.marks > 0, q.id)
    assert.equal(q.options.length, 4, q.id)
    assert.equal(new Set(q.options).size, 4, q.id)
    assert.ok(q.options[q.answer], q.id)
  }
  assert.equal(new Set(BANK.map((q) => q.text)).size, BANK.length)
  assert.equal(new Set(BANK.map((q) => q.id)).size, BANK.length)
})

test('1000 quizzes: right counts, right topics, no repeats, easy to hard', () => {
  for (let n = 0; n < 1000; n++) {
    const topics = TOPICS.filter((_, i) => (n % 15) + 1 & (1 << i))
    const available = countAvailable(BANK, topics)
    const counts = Object.fromEntries(DIFFICULTIES.map((d) => [d, Math.floor(Math.random() * (available[d] + 1))]))
    const quiz = generateQuiz(BANK, { topics, counts })
    for (const d of DIFFICULTIES) assert.equal(count(quiz, 'difficulty', d), counts[d])
    assert.ok(quiz.every((q) => topics.includes(q.topic)))
    assert.equal(new Set(quiz.map((q) => q.id)).size, quiz.length)
    const order = quiz.map((q) => DIFFICULTIES.indexOf(q.difficulty))
    assert.deepEqual(order, [...order].sort())
  }
})

test('topics are shared out evenly', () => {
  for (let n = 0; n < 200; n++) {
    const quiz = generateQuiz(BANK, CLOUD_COMBAT)
    const perTopic = TOPICS.map((t) => count(quiz, 'topic', t))
    assert.ok(Math.max(...perTopic) - Math.min(...perTopic) <= 1, perTopic.join())
  }
})

test('picks are random: every question gets used', () => {
  const seen = new Set()
  for (let n = 0; n < 500; n++) generateQuiz(BANK, CLOUD_COMBAT).forEach((q) => seen.add(q.id))
  assert.equal(seen.size, BANK.length)
})

test('Cloud Combat adds up to 120 marks', () => {
  assert.equal(totalMarks(generateQuiz(BANK, CLOUD_COMBAT)), 120)
})

test('a short bank says exactly what is missing', () => {
  const rules = { topics: ['Compute'], counts: { easy: 4, medium: 6, hard: 5 } }
  assert.deepEqual(findShortages(BANK, rules), [
    { difficulty: 'medium', missing: 2 },
    { difficulty: 'hard', missing: 2 },
  ])
  assert.throws(() => generateQuiz(BANK, rules), /Not enough/)
})

test('the same wording twice in a bank counts once', () => {
  const copy = { ...BANK[0], id: 'copy', text: '  ' + BANK[0].text.toUpperCase() }
  assert.deepEqual(countAvailable([...BANK, copy], TOPICS), countAvailable(BANK, TOPICS))
})

test('swapping keeps difficulty and topics, never repeats, and offers everything before repeating', () => {
  const rules = { topics: ['Storage', 'Compute'], counts: { easy: 5, medium: 0, hard: 0 } }
  let quiz = generateQuiz(BANK, rules)
  const rejected = []
  const offered = new Set()
  for (let n = 0; n < 3; n++) {
    const next = findReplacement(BANK, rules.topics, quiz, 0, rejected)
    assert.equal(next.difficulty, 'easy')
    assert.ok(rules.topics.includes(next.topic) && !quiz.some((q) => q.id === next.id))
    offered.add(next.id)
    rejected.push(quiz[0].id)
    quiz = [next, ...quiz.slice(1)]
  }
  assert.equal(offered.size, 3)
  assert.ok(findReplacement(BANK, rules.topics, quiz, 0, rejected), 'earlier questions come back when nothing else is left')
})

test('swapping reports when there is nothing to swap in', () => {
  const quiz = generateQuiz(BANK, { topics: ['Storage'], counts: { easy: 4, medium: 0, hard: 0 } })
  assert.equal(findReplacement(BANK, ['Storage'], quiz, 0), null)
})
