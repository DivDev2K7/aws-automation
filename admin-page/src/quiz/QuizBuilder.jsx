import React, { useEffect, useRef, useState } from 'react'
import StageHeader from '../StageHeader'
import { DIFFICULTIES, countAvailable, findReplacement, findShortages, generateQuiz, totalMarks } from './generator'
import { listQuestions, saveQuiz } from './db'
import QuestionBank from './QuestionBank'
import SavedQuizzes from './SavedQuizzes'
import { Button, ConfirmButton, Field, NAMES, plural } from './parts'

const MAX_MINUTES = 180
const TABS = [['quiz', 'Quiz'], ['saved', 'Saved quizzes'], ['bank', 'Question bank']]

// Starts with the club's Cloud Combat format. Numbers stay as text while they are being typed.
// `saved` is the database row of this quiz, `changed` means it differs from that row.
export const NEW_QUIZ = {
  type: 'proctored',
  title: '',
  minutes: '20',
  topics: null, // every topic in the bank
  counts: { easy: '5', medium: '5', hard: '3' },
  questions: null,
  rules: null, // the topics and counts that made `questions`, which Swap follows
  rejected: [],
  saved: null,
  changed: false,
}

// Choosing a type on the card starts a new quiz, unless there is unsaved work to come back to.
export const chooseType = (draft, type) =>
  draft.saved && !draft.changed ? { ...NEW_QUIZ, type } : { ...draft, type, changed: Boolean(draft.saved) || draft.changed }

const fromRow = (row) => ({
  ...NEW_QUIZ,
  type: row.type,
  title: row.title,
  minutes: String(row.minutes),
  topics: row.rules.topics,
  counts: Object.fromEntries(DIFFICULTIES.map((d) => [d, String(row.rules.counts[d])])),
  questions: row.questions,
  rules: row.rules,
  saved: row,
})

const whole = (text) => (/^\d{1,4}$/.test(text.trim()) ? Number(text) : NaN)

const validMinutes = (text) => whole(text) >= 1 && whole(text) <= MAX_MINUTES

function findErrors({ title, minutes, counts }, topics, bank) {
  const errors = {}
  if (!title.trim()) errors.title = 'Give the quiz a title.'
  if (!validMinutes(minutes)) errors.minutes = `Enter 1 to ${MAX_MINUTES} minutes.`
  if (!topics.length) errors.topics = 'Choose at least one topic.'
  const numbers = Object.fromEntries(DIFFICULTIES.map((d) => [d, whole(counts[d])]))
  for (const d of DIFFICULTIES) if (Number.isNaN(numbers[d])) errors[d] = 'Enter a whole number, or 0.'
  if (topics.length) {
    for (const { difficulty, missing } of findShortages(bank, { topics, counts: numbers })) {
      errors[difficulty] = `Needs ${plural(missing, `more ${difficulty} question`)}. Lower this or add to the bank.`
    }
  }
  if (DIFFICULTIES.every((d) => numbers[d] === 0)) errors.easy = 'Add at least one question.'
  return errors
}

function Rules({ draft, bank, allTopics, update, onGenerate, onKeep }) {
  const [tried, setTried] = useState(false)
  const formRef = useRef(null)
  const topics = draft.topics ? allTopics.filter((t) => draft.topics.includes(t)) : allTopics
  const errors = findErrors(draft, topics, bank)
  const available = countAvailable(bank, topics)
  // Shortages and bad numbers show at once; empty fields only after pressing a button.
  const early = (key) => (tried || draft.counts[key]?.trim() ? errors[key] : undefined)

  function check(needed, done) {
    if (!needed.length) return done()
    setTried(true)
    requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid=true]')?.focus())
    return undefined
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        check(Object.keys(errors), () => onGenerate(topics))
      }}
    >
      <div className="quiz-row quiz-row-title">
        <Field id="quiz-title" label="Quiz title" maxLength={80} value={draft.title} onChange={(e) => update({ title: e.target.value })} error={tried ? errors.title : undefined} />
        <Field id="quiz-minutes" label="Time limit (minutes)" inputMode="numeric" value={draft.minutes} onChange={(e) => update({ minutes: e.target.value })} error={tried || draft.minutes.trim() ? errors.minutes : undefined} />
      </div>
      <fieldset className="quiz-topics">
        <legend>Topics</legend>
        {allTopics.map((topic, i) => (
          <label key={topic} className="quiz-topic">
            <input
              type="checkbox"
              checked={topics.includes(topic)}
              aria-invalid={i === 0 && tried && Boolean(errors.topics)}
              onChange={(e) => update({ topics: allTopics.filter((t) => (t === topic ? e.target.checked : topics.includes(t))) })}
            />
            {topic}
          </label>
        ))}
        {errors.topics && <p className="quiz-help is-error">{errors.topics}</p>}
      </fieldset>
      <div className="quiz-row">
        {DIFFICULTIES.map((d) => (
          <Field
            key={d}
            id={`quiz-${d}`}
            label={`${NAMES[d]} questions`}
            inputMode="numeric"
            value={draft.counts[d]}
            onChange={(e) => update({ counts: { ...draft.counts, [d]: e.target.value } })}
            hint={`${available[d]} in the bank`}
            error={early(d)}
          />
        ))}
      </div>
      <div className="quiz-actions">
        <Button type="submit" look="primary" data-testid="quiz-generate">Generate quiz</Button>
        {draft.questions && (
          <Button onClick={() => check(['title', 'minutes'].filter((k) => errors[k]), onKeep)} data-testid="quiz-keep">
            Keep current questions
          </Button>
        )}
      </div>
    </form>
  )
}

function Review({ draft, busy, problem, onSwap, onGenerate, onEdit, onSave, onNew, onCopy }) {
  const { questions } = draft
  const published = draft.saved?.status === 'published'
  return (
    <>
      <p className="quiz-summary" data-testid="quiz-summary">
        {plural(questions.length, 'question')}, {totalMarks(questions)} marks, {plural(Number(draft.minutes), 'minute')}
      </p>
      <div className="quiz-actions">
        {published ? (
          <Button onClick={onCopy}>Make a copy</Button>
        ) : (
          <>
            <Button disabled={busy} onClick={onEdit} data-testid="quiz-edit">Change rules</Button>
            <Button disabled={busy} onClick={onGenerate} data-testid="quiz-again">Generate again</Button>
          </>
        )}
        <ConfirmButton skip={Boolean(draft.saved) && !draft.changed} confirm="Lose unsaved quiz?" disabled={busy} onConfirm={onNew}>
          New quiz
        </ConfirmButton>
      </div>
      <ol className="quiz-list">
        {questions.map((q, i) => (
          <li key={i} data-testid="quiz-question">
            <div className="quiz-question-top">
              <p className="quiz-meta">{i + 1}. {NAMES[q.difficulty]} / {q.topic} / {q.marks} marks</p>
              {!published && (
                <Button className="quiz-swap" disabled={busy} onClick={() => onSwap(i)} aria-label={`Swap question ${i + 1}`}>Swap</Button>
              )}
            </div>
            <h3>{q.text}</h3>
            <ul>
              {q.options.map((option, n) => (
                <li key={option} className={n === q.answer ? 'is-answer' : undefined}>
                  {option}
                  {n === q.answer && <span>Correct answer</span>}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <div className="quiz-publish">
        {!published && (
          <div className="quiz-actions">
            <Button disabled={busy || (Boolean(draft.saved) && !draft.changed)} onClick={() => onSave('draft')} data-testid="quiz-save">
              {draft.saved && !draft.changed ? 'Draft saved' : 'Save draft'}
            </Button>
            <ConfirmButton look="primary" confirm="Publish and lock?" disabled={busy} onConfirm={() => onSave('published')} data-testid="quiz-publish">
              Publish
            </ConfirmButton>
          </div>
        )}
        <p>
          {published ? 'Published and locked. ' : 'A published quiz can no longer be changed. '}
          Students cannot take quizzes yet, because the quiz page is not built.
        </p>
      </div>
      {problem && <p className="quiz-problem" role="alert">{problem}</p>}
    </>
  )
}

export default function QuizBuilder({ admin, draft, setDraft, onBack, onLogout }) {
  const [tab, setTab] = useState('quiz')
  const [editing, setEditing] = useState(!draft.questions || !draft.title.trim() || !validMinutes(draft.minutes))
  const [bank, setBank] = useState(null)
  const [bankProblem, setBankProblem] = useState('')
  const [round, setRound] = useState(0)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [message, setMessage] = useState('')
  const messageTimer = useRef(0)
  const headingRef = useRef(null)
  const reviewing = Boolean(draft.questions) && !editing
  const allTopics = [...new Set((bank ?? []).map((q) => q.topic))].sort()

  useEffect(() => {
    let active = true
    listQuestions().then(
      (rows) => active && setBank(rows),
      (err) => active && setBankProblem(err.message)
    )
    return () => {
      active = false
    }
  }, [round])

  useEffect(() => {
    window.scrollTo(0, 0)
    headingRef.current?.focus({ preventScroll: true })
  }, [tab, reviewing])

  useEffect(() => () => clearTimeout(messageTimer.current), [])

  function notify(text) {
    clearTimeout(messageTimer.current)
    setMessage(text)
    if (text) messageTimer.current = setTimeout(() => setMessage(''), 4000)
  }

  const update = (change) => {
    setProblem('')
    setDraft((d) => ({ ...d, ...change, changed: true }))
  }

  function start(next) {
    setDraft(next)
    setProblem('')
    setEditing(!next.questions)
    setTab('quiz')
  }

  function generate(topics) {
    const rules = { topics, counts: Object.fromEntries(DIFFICULTIES.map((d) => [d, Number(draft.counts[d])])) }
    update({ questions: generateQuiz(bank, rules), rules, rejected: [] })
    setEditing(false)
  }

  // From the review screen: the same rules, unless the bank has shrunk since.
  function generateAgain() {
    if (findShortages(bank, draft.rules).length) {
      notify('The bank no longer has enough questions. Change the rules.')
      return
    }
    update({ questions: generateQuiz(bank, draft.rules), rejected: [] })
    notify('New questions picked.')
  }

  function swap(index) {
    const old = draft.questions[index]
    const next = findReplacement(bank, draft.rules.topics, draft.questions, index, draft.rejected)
    if (!next) {
      notify(`No other ${old.difficulty} questions in these topics to swap in.`)
      return
    }
    update({
      questions: draft.questions.map((q, i) => (i === index ? next : q)),
      rejected: [...draft.rejected, old.id],
    })
    notify(`Question ${index + 1} swapped.`)
  }

  async function save(status) {
    setBusy(true)
    setProblem('')
    try {
      const row = await saveQuiz(draft.saved, {
        title: draft.title.trim(),
        type: draft.type,
        minutes: Number(draft.minutes),
        rules: draft.rules,
        questions: draft.questions,
        status,
      })
      setDraft((d) => ({ ...d, saved: row, changed: false }))
      notify(status === 'published' ? 'Quiz published.' : 'Draft saved.')
    } catch (err) {
      setProblem(err.message)
    } finally {
      setBusy(false)
    }
  }

  const title =
    tab === 'saved' ? 'Saved quizzes' : tab === 'bank' ? 'Question bank' : reviewing ? draft.title.trim() : 'Create a quiz'

  let body
  if (tab === 'saved') {
    body = (
      <SavedQuizzes
       
        unsaved={Boolean(draft.questions) && draft.changed}
        notify={notify}
        onOpen={(row) => start(fromRow(row))}
        onDeleted={(id) => setDraft((d) => (d.saved?.id === id ? { ...d, saved: null, changed: true } : d))}
      />
    )
  } else if (bankProblem) {
    body = (
      <div className="quiz-problem" role="alert">
        <p>{bankProblem}</p>
        <Button onClick={() => { setBankProblem(''); setRound(round + 1) }}>Try again</Button>
      </div>
    )
  } else if (!bank) {
    body = <p className="quiz-summary" role="status">Loading questions…</p>
  } else if (tab === 'bank') {
    body = <QuestionBank bank={bank} setBank={setBank} topics={allTopics} notify={notify} />
  } else if (reviewing) {
    body = (
      <Review
        draft={draft}
        busy={busy}
        problem={problem}
        onSwap={swap}
        onGenerate={generateAgain}
        onEdit={() => setEditing(true)}
        onSave={save}
        onNew={() => start({ ...NEW_QUIZ, type: draft.type })}
        onCopy={() => start({ ...draft, title: `${draft.title.slice(0, 75)} copy`, saved: null, changed: true })}
      />
    )
  } else if (!bank.length) {
    body = (
      <div className="quiz-empty">
        <p>The question bank is empty. Add some questions first, then a quiz can be made from them.</p>
        <Button look="primary" onClick={() => setTab('bank')}>Open question bank</Button>
      </div>
    )
  } else {
    body = (
      <>
        <p className="home-lead">Questions are picked at random from the bank and shared out between your topics.</p>
        <Rules draft={draft} bank={bank} allTopics={allTopics} update={update} onGenerate={generate} onKeep={() => setEditing(false)} />
      </>
    )
  }

  return (
    <main className="studio-stage" data-testid="quiz-builder">
      <StageHeader admin={admin} onLogout={onLogout} busy={busy}>
        <Button onClick={onBack} disabled={busy} data-testid="to-cards">All cards</Button>
      </StageHeader>
      <section className="quiz-panel">
        <nav className="quiz-tabs" aria-label="Quiz">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} disabled={busy} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </nav>
        {tab === 'quiz' && <p className="studio-eyebrow">{draft.type} quiz</p>}
        <h2 ref={headingRef} tabIndex={-1} className={tab === 'quiz' && reviewing ? 'is-own' : undefined}>{title}</h2>
        {body}
      </section>
      <p className={'quiz-message' + (message ? ' is-shown' : '')} role="status" data-testid="quiz-message">
        {message}
      </p>
    </main>
  )
}
