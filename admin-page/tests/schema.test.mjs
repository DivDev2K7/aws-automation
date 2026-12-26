import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { ADMIN, STUDENT, createFakeSupabase } from './fake-supabase.mjs'

let supabase
before(async () => { supabase = await createFakeSupabase() })
after(() => supabase.close())

const QUESTION = { topic: 'Compute', difficulty: 'easy', text: 'What is EC2?', options: ['A server', 'A file'], answer: 0, marks: 5 }
const addQuestion = (user, change = {}) => {
  const q = { ...QUESTION, ...change }
  return supabase.as(user, `insert into public.questions (topic, difficulty, text, options, answer, marks) values ($1,$2,$3,$4,$5,$6) returning *`,
    [q.topic, q.difficulty, q.text, JSON.stringify(q.options), q.answer, q.marks])
}
const addQuiz = (user, questions = [QUESTION], change = {}) => {
  const q = { title: 'Quiz', type: 'proctored', minutes: 20, status: 'draft', ...change }
  return supabase.as(user, `insert into public.quizzes (title, type, minutes, status, questions) values ($1,$2,$3,$4,$5) returning *`,
    [q.title, q.type, q.minutes, q.status, JSON.stringify(questions)])
}

test('the schema can be run again without losing anything', async () => {
  await addQuestion(ADMIN, { text: 'Kept?' })
  await supabase.db.exec(supabase.schema)
  assert.equal((await supabase.as(ADMIN, `select * from public.questions where text = 'Kept?'`)).length, 1)
})

test('visitors and logged-in non-admins cannot read or change questions, quizzes or the admin list', async () => {
  await addQuestion(ADMIN, { text: 'Secret question' })
  await addQuiz(ADMIN, [QUESTION], { status: 'published' })
  for (const table of ['questions', 'quizzes']) {
    await assert.rejects(supabase.as(null, `select * from public.${table}`), /permission denied/)
    await assert.rejects(supabase.as(null, `delete from public.${table}`), /permission denied/)
    assert.deepEqual(await supabase.as(STUDENT, `select * from public.${table}`), [])
    assert.deepEqual(await supabase.as(STUDENT, `delete from public.${table} returning *`), [])
  }
  await assert.rejects(addQuestion(STUDENT, { text: 'x' }), /row-level security/)
  await assert.rejects(addQuiz(STUDENT), /row-level security/)
  await assert.rejects(supabase.as(STUDENT, `insert into public.admins (user_id, name) values ('${STUDENT}', 'Me')`), /permission denied/)
  assert.deepEqual(await supabase.as(STUDENT, `update public.questions set answer = 1 returning *`), [])
  assert.ok((await supabase.as(ADMIN, `select * from public.questions`)).length >= 1)
})

test('broken questions are refused', async () => {
  const bad = [{ topic: ' ' }, { difficulty: 'tricky' }, { text: ' ' }, { text: 'x'.repeat(501) }, { options: ['One'] }, { options: 'text' }, { options: {} },
    { options: Array(7).fill('x') }, { options: ['A', ' '] }, { options: ['A', 3] }, { answer: 2 }, { answer: -1 }, { marks: 0 }]
  for (const change of bad) await assert.rejects(addQuestion(ADMIN, { text: 'Bad?', ...change }), /check constraint/, JSON.stringify(change))
})

test('the same wording cannot be added twice', async () => {
  await addQuestion(ADMIN, { text: 'What is a bucket?' })
  await assert.rejects(addQuestion(ADMIN, { text: '  what IS a   bucket? ' }), /questions_text_unique/)
})

test('broken quizzes are refused', async () => {
  for (const questions of [[], {}, ['x'], [{ ...QUESTION, answer: 5 }], [{ ...QUESTION, answer: '0' }], [{ ...QUESTION, answer: 0.5 }], [{ ...QUESTION, marks: 0 }], [{ ...QUESTION, text: '' }], [QUESTION, {}]])
    await assert.rejects(addQuiz(ADMIN, questions), /check constraint/, JSON.stringify(questions))
  for (const change of [{ title: ' ' }, { minutes: 0 }, { minutes: 181 }, { type: 'interview' }, { status: 'live' }])
    await assert.rejects(addQuiz(ADMIN, [QUESTION], change), /check constraint/)
})

test('a draft can change; a published quiz cannot, and bank edits never reach it', async () => {
  const [question] = await addQuestion(ADMIN, { text: 'Original wording' })
  const [quiz] = await addQuiz(ADMIN, [question])
  const [renamed] = await supabase.as(ADMIN, `update public.quizzes set title = 'New', status = 'published' where id = $1 returning *`, [quiz.id])
  assert.equal(renamed.title, 'New')
  assert.ok(renamed.updated_at > quiz.updated_at)
  await assert.rejects(supabase.as(ADMIN, `update public.quizzes set title = 'Again' where id = $1`, [quiz.id]), /cannot be changed/)
  await assert.rejects(supabase.as(ADMIN, `update public.quizzes set status = 'draft' where id = $1`, [quiz.id]), /cannot be changed/)
  await supabase.as(ADMIN, `delete from public.questions where id = $1`, [question.id])
  const [after] = await supabase.as(ADMIN, `select questions from public.quizzes where id = $1`, [quiz.id])
  assert.equal(after.questions[0].text, 'Original wording')
})
