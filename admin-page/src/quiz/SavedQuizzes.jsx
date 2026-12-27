import React, { useEffect, useState } from 'react'
import { totalMarks } from './generator'
import { deleteQuiz, listQuizzes } from './db'
import { Button, ConfirmButton, Field, plural } from './parts'

const when = (time) => new Date(time).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })

export default function SavedQuizzes({ unsaved, onOpen, onDeleted, onGoToQuiz, notify }) {
  const [quizzes, setQuizzes] = useState(null)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [round, setRound] = useState(0)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    let active = true
    listQuizzes().then(
      (rows) => active && setQuizzes(rows),
      (err) => active && setProblem(err.message)
    )
    return () => {
      active = false
    }
  }, [round])

  async function remove(quiz) {
    setBusy(true)
    setProblem('')
    try {
      await deleteQuiz(quiz)
      setQuizzes((all) => all.filter((q) => q.id !== quiz.id))
      onDeleted(quiz.id)
      notify('Quiz deleted.')
    } catch (err) {
      setProblem(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (problem) {
    return (
      <div className="quiz-problem" role="alert">
        <p>{problem}</p>
        <Button onClick={() => { setProblem(''); setRound(round + 1) }}>Reload</Button>
      </div>
    )
  }

  if (!quizzes) return <p className="quiz-summary" role="status">Loading…</p>

  if (quizzes.length === 0) {
    return (
      <div className="studio-list-empty">
        <h3>No saved quizzes yet</h3>
        <p>No saved quizzes yet. Generate a quiz from the Quiz tab and save a draft to see it here.</p>
        {onGoToQuiz && <Button look="primary" onClick={onGoToQuiz}>Go to Quiz</Button>}
      </div>
    )
  }

  const words = search.trim().toLowerCase()
  const found = quizzes.filter(
    (q) =>
      (!status || q.status === status) &&
      (!words || q.title.toLowerCase().includes(words) || q.type.toLowerCase().includes(words))
  )

  return (
    <div className="studio-list-shell">
      <div className="studio-list-toolbar">
        <Field
          id="saved-quiz-search"
          label="Search quizzes"
          type="search"
          wrapperClassName="quiz-field--search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Field id="saved-quiz-status" label="Status" as="select" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
        </Field>
        <p className="studio-list-count">{plural(found.length, 'quiz').replace('quizs', 'quizzes')}</p>
      </div>

      {found.length === 0 ? (
        <div className="studio-list-empty">
          <p>No saved quizzes match.</p>
        </div>
      ) : (
        <ul className="studio-list-rows">
          {found.map((quiz) => (
            <li key={quiz.id} className="studio-list-row" data-testid="saved-quiz">
              <div className="studio-list-main">
                <div className="studio-list-title-line">
                  <h3>{quiz.title}</h3>
                  <span className={'studio-badge' + (quiz.status === 'published' ? ' studio-badge--live' : '')}>
                    {quiz.status === 'published' ? 'Published' : 'Draft'}
                  </span>
                </div>
                <p className="quiz-meta">
                  {quiz.status === 'published' ? 'Published' : 'Draft'} / {quiz.type} / {plural(quiz.questions.length, 'question')} / {totalMarks(quiz.questions)} marks · {when(quiz.updated_at)}
                </p>
              </div>
              <div className="studio-list-actions">
                <ConfirmButton className="studio-btn-compact" skip={!unsaved} confirm="Lose unsaved quiz?" disabled={busy} onConfirm={() => onOpen(quiz)}>
                  Open
                </ConfirmButton>
                <ConfirmButton look="quiet-danger" className="studio-btn-compact" confirm="Confirm delete" disabled={busy} onConfirm={() => remove(quiz)}>
                  Delete
                </ConfirmButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
