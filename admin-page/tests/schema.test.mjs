import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { SCHEMA, createPracticeDb } from '../server/practice.mjs'

let db
before(async () => { db = await createPracticeDb() })
after(() => db.close())
const sql = async (text, params) => (await db.query(text, params)).rows

const QUESTION = { topic: 'Compute', difficulty: 'easy', text: 'What is EC2?', options: ['A server', 'A file'], answer: 0, marks: 5 }
const addQuestion = (change = {}) => {
  const q = { ...QUESTION, ...change }
  return sql(`insert into public.questions (topic, difficulty, text, options, answer, marks) values ($1,$2,$3,$4,$5,$6) returning *`,
    [q.topic, q.difficulty, q.text, JSON.stringify(q.options), q.answer, q.marks])
}
const addQuiz = (questions = [QUESTION], change = {}) => {
  const q = { title: 'Quiz', type: 'proctored', minutes: 20, status: 'draft', ...change }
  return sql(`insert into public.quizzes (title, type, minutes, status, questions) values ($1,$2,$3,$4,$5) returning *`,
    [q.title, q.type, q.minutes, q.status, JSON.stringify(questions)])
}

test('the schema can be run again without losing anything', async () => {
  await addQuestion({ text: 'Kept?' })
  await db.exec(SCHEMA)
  assert.equal((await sql(`select * from public.questions where text = 'Kept?'`)).length, 1)
})

test('broken questions are refused', async () => {
  const bad = [{ topic: ' ' }, { difficulty: 'tricky' }, { text: ' ' }, { text: 'x'.repeat(501) }, { options: ['One'] }, { options: 'text' }, { options: {} },
    { options: Array(7).fill('x') }, { options: ['A', ' '] }, { options: ['A', 3] }, { answer: 2 }, { answer: -1 }, { marks: 0 }]
  for (const change of bad) await assert.rejects(addQuestion({ text: 'Bad?', ...change }), /check constraint/, JSON.stringify(change))
})

test('the same wording cannot be added twice', async () => {
  await addQuestion({ text: 'What is a bucket?' })
  await assert.rejects(addQuestion({ text: '  what IS a   bucket? ' }), /questions_text_unique/)
})

test('broken quizzes are refused', async () => {
  for (const questions of [[], {}, ['x'], [{ ...QUESTION, answer: 5 }], [{ ...QUESTION, answer: '0' }], [{ ...QUESTION, answer: 0.5 }], [{ ...QUESTION, marks: 0 }], [{ ...QUESTION, text: '' }], [QUESTION, {}]])
    await assert.rejects(addQuiz(questions), /check constraint/, JSON.stringify(questions))
  for (const change of [{ title: ' ' }, { minutes: 0 }, { minutes: 181 }, { type: 'interview' }, { status: 'live' }])
    await assert.rejects(addQuiz([QUESTION], change), /check constraint/)
})

test('a draft can change; a published quiz cannot, and bank edits never reach it', async () => {
  const [question] = await addQuestion({ text: 'Original wording' })
  const [quiz] = await addQuiz([question])
  const [renamed] = await sql(`update public.quizzes set title = 'New', status = 'published' where id = $1 returning *`, [quiz.id])
  assert.equal(renamed.title, 'New')
  assert.ok(renamed.updated_at > quiz.updated_at)
  await assert.rejects(sql(`update public.quizzes set title = 'Again' where id = $1`, [quiz.id]), /cannot be changed/)
  await assert.rejects(sql(`update public.quizzes set status = 'draft' where id = $1`, [quiz.id]), /cannot be changed/)
  await sql(`delete from public.questions where id = $1`, [question.id])
  const [after] = await sql(`select questions from public.quizzes where id = $1`, [quiz.id])
  assert.equal(after.questions[0].text, 'Original wording')
})
