// Every request the quiz screens make.
import { api } from '../api'

const version = (quiz) => '?version=' + encodeURIComponent(quiz.updated_at)

export const listQuestions = () => api('GET', '/questions')
export const addQuestions = (questions) => api('POST', '/questions', questions)
export const updateQuestion = (id, question) => api('PATCH', `/questions/${id}`, question)
export const deleteQuestion = (id) => api('DELETE', `/questions/${id}`)

export const listQuizzes = () => api('GET', '/quizzes')
export const deleteQuiz = (quiz) => api('DELETE', `/quizzes/${quiz.id}${version(quiz)}`)
// `saved` is the row this quiz was last saved as, or null for a new quiz.
export const saveQuiz = (saved, quiz) =>
  saved ? api('PATCH', `/quizzes/${saved.id}${version(saved)}`, quiz) : api('POST', '/quizzes', quiz)
