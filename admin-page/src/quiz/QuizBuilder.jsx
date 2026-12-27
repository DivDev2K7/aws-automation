import React, { useEffect, useRef, useState } from 'react'
import { CardsIcon, CheckIcon } from '../icons'
import { DIFFICULTIES, countAvailable, findReplacement, findShortages, generateQuiz, totalMarks } from './generator'
import { listQuestions, saveQuiz } from './db'
import QuestionBank from './QuestionBank'
import SavedQuizzes from './SavedQuizzes'
import { Button, ConfirmButton, Field, NAMES, Toast, plural } from './parts'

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

// Calculates exact min–max total marks from the actual bank questions matching the selected topics.
function marksRange(bank, topics, counts) {
  if (!topics.length) return null
  let minTotal = 0
  let maxTotal = 0
  for (const d of DIFFICULTIES) {
    const n = counts[d]
    if (!Number.isFinite(n) || n < 0) return null
    if (n === 0) continue
    const marks = bank
      .filter((q) => topics.includes(q.topic) && q.difficulty === d)
      .map((q) => q.marks)
      .sort((a, b) => a - b)
    if (marks.length < n) return null
    for (let i = 0; i < n; i++) {
      minTotal += marks[i]
      maxTotal += marks[marks.length - 1 - i]
    }
  }
  return [minTotal, maxTotal]
}

function Rules({ draft, bank, allTopics, update, onGenerate, onKeep }) {
  const [tried, setTried] = useState(false)
  const [focusTick, setFocusTick] = useState(0)
  const formRef = useRef(null)
  const topics = draft.topics ? allTopics.filter((t) => draft.topics.includes(t)) : allTopics
  const errors = findErrors(draft, topics, bank)
  const available = countAvailable(bank, topics)
  // Shortages and bad numbers show at once; empty fields only after pressing a button.
  const early = (key) => (tried || draft.counts[key]?.trim() ? errors[key] : undefined)

  useEffect(() => {
    if (focusTick) formRef.current?.querySelector('[aria-invalid=true]')?.focus()
  }, [focusTick])

  const counts = Object.fromEntries(DIFFICULTIES.map((d) => [d, whole(draft.counts[d])]))
  const validCounts = DIFFICULTIES.every((d) => Number.isFinite(counts[d]) && counts[d] >= 0)
  const totalQuestions = validCounts ? DIFFICULTIES.reduce((s, d) => s + counts[d], 0) : null
  const range = validCounts ? marksRange(bank, topics, counts) : null
  const mins = validMinutes(draft.minutes) ? whole(draft.minutes) : null
  const totalAvailable = DIFFICULTIES.reduce((s, d) => s + available[d], 0)

  let timePerQ = '—'
  if (mins && totalQuestions && totalQuestions > 0) {
    const per = mins / totalQuestions
    timePerQ = per >= 1 ? `${per % 1 === 0 ? per : per.toFixed(1)} min` : `${Math.round(per * 60)} sec`
  }

  function check(needed, done) {
    if (!needed.length) return done()
    setTried(true)
    setFocusTick((t) => t + 1)
    return undefined
  }

  return (
    <div className="quiz-rules-split">
      <form
        ref={formRef}
        className="editor-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          check(Object.keys(errors), () => onGenerate(topics))
        }}
      >
        <div className="editor-section">
          <h3>Details and topics</h3>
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
          <div className="quiz-difficulty-group" role="group" aria-labelledby="quiz-diff-label">
            <p id="quiz-diff-label" className="quiz-group-title">Questions by difficulty</p>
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
          </div>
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

      <aside className="quiz-summary-card" aria-label="Quiz summary">
        <h3>Summary</h3>
        <dl className="quiz-summary-list">
          <div className="quiz-summary-item">
            <dt>Total questions</dt>
            <dd>{totalQuestions !== null ? totalQuestions : '—'}</dd>
          </div>
          <div className="quiz-summary-item">
            <dt>Total marks</dt>
            <dd>{range ? (range[0] === range[1] ? range[0] : `${range[0]}–${range[1]}`) : '—'}</dd>
          </div>
          <div className="quiz-summary-item">
            <dt>Time per question</dt>
            <dd>{timePerQ}</dd>
          </div>
          <div className="quiz-summary-item">
            <dt>Available in bank</dt>
            <dd>{totalAvailable}</dd>
          </div>
        </dl>
        <p className="quiz-summary-sub">
          {available.easy} easy · {available.medium} medium · {available.hard} hard
        </p>
      </aside>
    </div>
  )
}

function Review({ draft, busy, problem, onSwap, onGenerate, onEdit, onSave, onNew, onCopy }) {
  const { questions } = draft
  const published = draft.saved?.status === 'published'
  return (
    <>
      <div className="quiz-review-bar">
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
      </div>

      <ol className="quiz-list studio-form-pad">
        {questions.map((q, i) => (
          <li key={i} data-testid="quiz-question">
            <div className="quiz-question-top">
              <p className="quiz-meta">
                <span className="quiz-q-num">{i + 1}.</span>{' '}
                {NAMES[q.difficulty]} / {q.topic} / {q.marks} marks
              </p>
              {!published && (
                <Button look="secondary" className="studio-btn-compact quiz-swap" disabled={busy} onClick={() => onSwap(i)} aria-label={`Swap question ${i + 1}`}>
                  Swap
                </Button>
              )}
            </div>
            <h3>{q.text}</h3>
            <ul>
              {q.options.map((option, n) => (
                <li key={option} className={n === q.answer ? 'is-answer' : undefined}>
                  <span>{option}</span>
                  {n === q.answer && (
                    <span className="quiz-answer-tag">
                      <CheckIcon />
                      Correct answer
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>

      {problem && <p className="quiz-problem" role="alert">{problem}</p>}

      <div className="studio-action-bar">
        <div className="studio-action-state">
          {draft.saved && !draft.changed && <CheckIcon />}
          <span>
            {published
              ? 'Published and locked. Students cannot take quizzes yet, because the quiz page is not built.'
              : 'A published quiz can no longer be changed.'}
          </span>
        </div>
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
      </div>
    </>
  )
}

export default function QuizBuilder({ draft, setDraft, onBack, onBusyChange, onLeaveGuard }) {
  const [tab, setTab] = useState('quiz')
  const [editing, setEditing] = useState(!draft.questions || !draft.title.trim() || !validMinutes(draft.minutes))
  const [bank, setBank] = useState(null)
  const [bankProblem, setBankProblem] = useState('')
  const [round, setRound] = useState(0)
  const [busy, setBusy] = useState(false)
  const [questionDirty, setQuestionDirty] = useState(false)
  const [tabPrompt, setTabPrompt] = useState(null)
  const [problem, setProblem] = useState('')
  const [message, setMessage] = useState('')
  const messageTimer = useRef(0)
  const headingRef = useRef(null)
  const reviewing = Boolean(draft.questions) && !editing
  const allTopics = [...new Set((bank ?? []).map((q) => q.topic))].sort()

  useEffect(() => {
    onBusyChange?.(busy)
  }, [busy, onBusyChange])

  useEffect(() => {
    onLeaveGuard?.(questionDirty ? 'Lose this question?' : '')
    return () => onLeaveGuard?.('')
  }, [questionDirty, onLeaveGuard])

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
        onGoToQuiz={() => setTab('quiz')}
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
    body = <QuestionBank bank={bank} setBank={setBank} topics={allTopics} notify={notify} onDirtyChange={setQuestionDirty} />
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
      <div className="studio-list-empty">
        <h3>No questions in the bank yet</h3>
        <p>The question bank is empty. Add some questions first, then a quiz can be made from them.</p>
        <Button look="primary" onClick={() => setTab('bank')}>Open question bank</Button>
      </div>
    )
  } else {
    body = (
      <>
        <p className="studio-lead">Questions are picked at random from the bank and shared out between your topics.</p>
        <Rules draft={draft} bank={bank} allTopics={allTopics} update={update} onGenerate={generate} onKeep={() => setEditing(false)} />
      </>
    )
  }

  function chooseTab(id) {
    if (id === tab) return
    if (questionDirty) {
      setTabPrompt(id)
      return
    }
    setTabPrompt(null)
    setTab(id)
  }

  return (
    <div className="studio-page" data-testid="quiz-builder">
      <nav className="studio-tabs" aria-label="Quiz">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} disabled={busy} onClick={() => chooseTab(id)}>
            {label}
          </button>
        ))}
      </nav>
      {tabPrompt && (
        <div className="leave-prompt" role="alertdialog" aria-label="Unsaved question" data-testid="tab-leave-prompt">
          <p>Lose this question?</p>
          <div className="leave-prompt-actions">
            <Button onClick={() => setTabPrompt(null)} data-testid="tab-leave-cancel">Keep editing</Button>
            <Button look="danger" onClick={() => { setTabPrompt(null); setQuestionDirty(false); setTab(tabPrompt) }} data-testid="tab-leave-confirm">Leave</Button>
          </div>
        </div>
      )}
      <div className="studio-page-head">
        <div className="studio-title-row">
          <h2 ref={headingRef} tabIndex={-1}>{title}</h2>
          {tab === 'quiz' && <span className="studio-badge">{draft.type} quiz</span>}
        </div>
        <ConfirmButton look="quiet" skip={!questionDirty} confirm="Lose this question?" onConfirm={onBack} disabled={busy} data-testid="to-cards">
          <CardsIcon />
          <span>All cards</span>
        </ConfirmButton>
      </div>
      {body}
      <Toast message={message} testId="quiz-message" />
    </div>
  )
}
