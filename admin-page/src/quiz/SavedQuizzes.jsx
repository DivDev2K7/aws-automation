import React, { useEffect, useState } from 'react'
import { totalMarks } from './generator'
import { deleteQuiz, listQuizzes } from './db'
import { Button, ConfirmButton, plural } from './parts'

const when = (time) => new Date(time).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })

export default function SavedQuizzes({ supabase, unsaved, onOpen, onDeleted, notify }) {
  const [quizzes, setQuizzes] = useState(null)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [round, setRound] = useState(0)

  useEffect(() => {
    let active = true
    listQuizzes(supabase).then(
      (rows) => active && setQuizzes(rows),
      (err) => active && setProblem(err.message)
    )
    return () => {
      active = false
    }
  }, [supabase, round])

  async function remove(quiz) {
    setBusy(true)
    setProblem('')
    try {
      await deleteQuiz(supabase, quiz)
      setQuizzes((all) => all.filter((q) => q.id !== quiz.id))
      onDeleted(quiz.id)
      notify('Quiz deleted.')
    } catch (err) {
      setProblem(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {problem && (
        <div className="quiz-problem" role="alert">
          <p>{problem}</p>
          <Button onClick={() => { setProblem(''); setRound(round + 1) }}>Reload</Button>
        </div>
      )}
      {!quizzes && !problem && <p className="quiz-summary" role="status">Loading…</p>}
      {quizzes?.length === 0 && <p className="quiz-summary">No saved quizzes yet.</p>}
      <ul className="quiz-list">
        {quizzes?.map((quiz) => (
          <li key={quiz.id} data-testid="saved-quiz">
            <div className="quiz-question-top">
              <h3>{quiz.title}</h3>
              <div className="quiz-actions">
                <ConfirmButton skip={!unsaved} confirm="Lose unsaved quiz?" disabled={busy} onConfirm={() => onOpen(quiz)}>Open</ConfirmButton>
                <ConfirmButton confirm="Confirm delete" disabled={busy} onConfirm={() => remove(quiz)}>Delete</ConfirmButton>
              </div>
            </div>
            <p className="quiz-meta">
              {quiz.status === 'published' ? 'Published' : 'Draft'} / {quiz.type} / {plural(quiz.questions.length, 'question')} / {totalMarks(quiz.questions)} marks
            </p>
            <p className="quiz-meta">{when(quiz.updated_at)}</p>
          </li>
        ))}
      </ul>
    </>
  )
}
