import React, { useEffect, useRef, useState } from 'react'
import StageHeader from '../StageHeader'
import { DIFFICULTIES, countAvailable, findReplacement, findShortages, generateQuiz, totalMarks } from './generator'
import { SAMPLE_QUESTIONS } from './sample-questions'

const BANK = SAMPLE_QUESTIONS
const TOPICS = [...new Set(BANK.map((q) => q.topic))]
const NAMES = { easy: 'Easy', medium: 'Medium', hard: 'Hard' }
const MAX_MINUTES = 180

// Starts with the club's Cloud Combat format. Numbers stay as text while they are being typed.
export const NEW_QUIZ = {
  title: '',
  minutes: '20',
  topics: TOPICS,
  counts: { easy: '5', medium: '5', hard: '3' },
  questions: null,
  rejected: [],
}

const whole = (text) => (/^\d{1,4}$/.test(text.trim()) ? Number(text) : NaN)
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

function findErrors({ title, minutes, topics, counts }) {
  const errors = {}
  if (!title.trim()) errors.title = 'Give the quiz a title.'
  const time = whole(minutes)
  if (!(time >= 1 && time <= MAX_MINUTES)) errors.minutes = `Enter 1 to ${MAX_MINUTES} minutes.`
  if (!topics.length) errors.topics = 'Choose at least one topic.'
  const numbers = Object.fromEntries(DIFFICULTIES.map((d) => [d, whole(counts[d])]))
  for (const d of DIFFICULTIES) if (Number.isNaN(numbers[d])) errors[d] = 'Enter a whole number, or 0.'
  if (topics.length) {
    for (const { difficulty, missing } of findShortages(BANK, { topics, counts: numbers })) {
      errors[difficulty] = `Needs ${plural(missing, `more ${difficulty} question`)}. Lower this or add a topic.`
    }
  }
  if (DIFFICULTIES.every((d) => numbers[d] === 0)) errors.easy = 'Add at least one question.'
  return errors
}

function Field({ id, label, hint, error, ...input }) {
  return (
    <div className="quiz-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="studio-input"
        aria-invalid={Boolean(error)}
        aria-describedby={`${id}-help`}
        autoComplete="off"
        {...input}
      />
      <p id={`${id}-help`} className={'quiz-help' + (error ? ' is-error' : '')}>
        {error || hint}
      </p>
    </div>
  )
}

function Rules({ draft, update, onGenerate }) {
  const [tried, setTried] = useState(false)
  const formRef = useRef(null)
  const errors = findErrors(draft)
  const available = countAvailable(BANK, draft.topics)
  // Shortages and bad numbers show at once; empty fields only after pressing Generate.
  const early = (key) => (tried || draft.counts[key]?.trim() ? errors[key] : undefined)

  function submit(e) {
    e.preventDefault()
    if (!Object.keys(errors).length) return onGenerate()
    setTried(true)
    requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid=true]')?.focus())
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate>
      <div className="quiz-row quiz-row-title">
        <Field
          id="quiz-title"
          label="Quiz title"
          maxLength={80}
          value={draft.title}
          onChange={(e) => update({ title: e.target.value })}
          error={tried ? errors.title : undefined}
        />
        <Field
          id="quiz-minutes"
          label="Time limit (minutes)"
          inputMode="numeric"
          value={draft.minutes}
          onChange={(e) => update({ minutes: e.target.value })}
          error={tried || draft.minutes.trim() ? errors.minutes : undefined}
        />
      </div>

      <fieldset className="quiz-topics">
        <legend>Topics</legend>
        {TOPICS.map((topic, i) => (
          <label key={topic} className="quiz-topic">
            <input
              type="checkbox"
              checked={draft.topics.includes(topic)}
              aria-invalid={i === 0 && tried && Boolean(errors.topics)}
              onChange={(e) =>
                update({ topics: TOPICS.filter((t) => (t === topic ? e.target.checked : draft.topics.includes(t))) })
              }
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

      <button type="submit" className="studio-btn studio-btn-primary" data-testid="quiz-generate">
        Generate quiz
      </button>
    </form>
  )
}

function Review({ draft, onSwap, onGenerate, onEdit }) {
  const { questions } = draft
  return (
    <>
      <p className="quiz-summary" data-testid="quiz-summary">
        {plural(questions.length, 'question')}, {totalMarks(questions)} marks, {plural(Number(draft.minutes), 'minute')}
      </p>
      <div className="quiz-actions">
        <button type="button" className="studio-btn studio-btn-secondary" onClick={onEdit} data-testid="quiz-edit">
          Change rules
        </button>
        <button type="button" className="studio-btn studio-btn-secondary" onClick={onGenerate} data-testid="quiz-again">
          Generate again
        </button>
      </div>
      <ol className="quiz-list">
        {questions.map((q, i) => (
          <li key={i} data-testid="quiz-question">
            <div className="quiz-question-top">
              <p className="quiz-meta">
                {i + 1}. {NAMES[q.difficulty]} / {q.topic} / {q.marks} marks
              </p>
              <button
                type="button"
                className="studio-btn studio-btn-secondary quiz-swap"
                onClick={() => onSwap(i)}
                aria-label={`Swap question ${i + 1}`}
              >
                Swap
              </button>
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
        <button type="button" className="studio-btn studio-btn-primary" disabled data-testid="quiz-publish">
          Publish
        </button>
        <p>Publishing needs the database, which comes in the next step. This quiz is lost if you refresh or log out.</p>
      </div>
    </>
  )
}

export default function QuizBuilder({ admin, type, draft, setDraft, onBack, onLogout }) {
  const [reviewing, setReviewing] = useState(Boolean(draft.questions))
  const [message, setMessageText] = useState('')
  const messageTimer = useRef(0)
  const headingRef = useRef(null)

  useEffect(() => {
    window.scrollTo(0, 0)
    headingRef.current?.focus({ preventScroll: true })
  }, [reviewing])

  useEffect(() => () => clearTimeout(messageTimer.current), [])

  function setMessage(text) {
    clearTimeout(messageTimer.current)
    setMessageText(text)
    if (text) messageTimer.current = setTimeout(() => setMessageText(''), 4000)
  }

  const update = (change) => setDraft((d) => ({ ...d, ...change }))

  function generate() {
    const counts = Object.fromEntries(DIFFICULTIES.map((d) => [d, Number(draft.counts[d])]))
    // The topics are kept with the questions, so swapping always follows the rules that made this quiz.
    update({ questions: generateQuiz(BANK, { topics: draft.topics, counts }), quizTopics: draft.topics, rejected: [] })
    setMessage(reviewing ? 'New questions picked.' : '')
    setReviewing(true)
  }

  function swap(index) {
    const old = draft.questions[index]
    const next = findReplacement(BANK, draft.quizTopics, draft.questions, index, draft.rejected)
    if (!next) {
      setMessage(`No other ${old.difficulty} questions in these topics to swap in.`)
      return
    }
    update({
      questions: draft.questions.map((q, i) => (i === index ? next : q)),
      rejected: [...draft.rejected, old.id],
    })
    setMessage(`Question ${index + 1} swapped.`)
  }

  return (
    <main className="studio-stage" data-testid="quiz-builder">
      <StageHeader admin={admin} onLogout={onLogout}>
        <button type="button" className="studio-btn studio-btn-secondary" onClick={onBack} data-testid="to-cards">
          Cards
        </button>
      </StageHeader>
      <section className="quiz-panel">
        <p className="studio-eyebrow">{type} quiz</p>
        <h2 ref={headingRef} tabIndex={-1}>
          {reviewing ? draft.title.trim() : 'Create a quiz'}
        </h2>
        {reviewing ? (
          <Review
            draft={draft}
            onSwap={swap}
            onGenerate={generate}
            onEdit={() => {
              setMessage('')
              setReviewing(false)
            }}
          />
        ) : (
          <>
            <p className="home-lead">
              Questions are picked at random from the bank and shared out between your topics. These are sample questions.
            </p>
            <Rules draft={draft} update={update} onGenerate={generate} />
          </>
        )}
      </section>
      <p className={'quiz-message' + (message ? ' is-shown' : '')} role="status" data-testid="quiz-message">
        {message}
      </p>
    </main>
  )
}
