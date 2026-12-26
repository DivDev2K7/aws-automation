// Every database call the quiz screens make. Each one throws an Error whose message can be shown to the admin.
const QUESTION = 'id, topic, difficulty, text, options, answer, marks'
const QUIZ = 'id, title, type, minutes, rules, questions, status, updated_at'
const PAGE = 1000 // Supabase returns at most this many rows at once

function explain(error) {
  const text = String(error.message)
  if (error.code === '23505') return 'This question is already in the bank.'
  if (/published quiz cannot be changed/.test(text)) return 'This quiz is already published, so it cannot be changed.'
  if (['PGRST205', '42P01'].includes(error.code)) return 'The quiz tables are missing. Run admin-page/supabase/schema.sql in Supabase.'
  if (error.code === '42501' || /JWT/.test(text)) return 'Your login has ended or lost admin access. Log out and in again.'
  if (/fetch|network/i.test(text)) return 'Could not reach the database. Check your connection and try again.'
  return 'Something went wrong. Please try again.'
}

async function run(query) {
  const { data, error } = await query
  if (error) throw new Error(explain(error))
  return data
}

// An update or delete that matches nothing means another admin got there first.
async function runOne(query) {
  const [row] = await run(query)
  if (!row) throw new Error('Someone else changed or deleted this. Reload the list and try again.')
  return row
}

export async function listQuestions(supabase) {
  const all = []
  for (;;) {
    const page = await run(
      supabase.from('questions').select(QUESTION).order('created_at').order('id').range(all.length, all.length + PAGE - 1)
    )
    all.push(...page)
    if (page.length < PAGE) return all
  }
}

export const addQuestions = (supabase, questions) => run(supabase.from('questions').insert(questions).select(QUESTION))
export const updateQuestion = (supabase, id, question) =>
  runOne(supabase.from('questions').update(question).eq('id', id).select(QUESTION))
export const deleteQuestion = (supabase, id) => runOne(supabase.from('questions').delete().eq('id', id).select('id'))

export const listQuizzes = (supabase) =>
  run(supabase.from('quizzes').select(QUIZ).order('updated_at', { ascending: false }))
export const deleteQuiz = (supabase, quiz) =>
  runOne(supabase.from('quizzes').delete().eq('id', quiz.id).eq('updated_at', quiz.updated_at).select('id'))

// `saved` is the row this quiz was last saved as, or null for a new quiz.
export const saveQuiz = (supabase, saved, quiz) =>
  runOne(
    saved
      ? supabase.from('quizzes').update(quiz).eq('id', saved.id).eq('updated_at', saved.updated_at).select(QUIZ)
      : supabase.from('quizzes').insert(quiz).select(QUIZ)
  )
