import React, { useRef, useState } from 'react'
import { DIFFICULTIES } from './generator'
import { LETTERS, TEMPLATE, checkQuestion, decodeFile, readSpreadsheet } from './questions'
import { SAMPLE_QUESTIONS } from './sample-questions'
import { addQuestions, deleteQuestion, updateQuestion } from './db'
import { Button, ConfirmButton, Field, NAMES, plural } from './parts'

const SHOWN = 50

function QuestionForm({ question, topics, onSave, onCancel }) {
  const [values, setValues] = useState(() => ({
    topic: question?.topic ?? '',
    difficulty: question?.difficulty ?? 'easy',
    text: question?.text ?? '',
    options: LETTERS.map((_, i) => question?.options[i] ?? ''),
    answer: question?.answer ?? -1,
    marks: question ? String(question.marks) : '',
  }))
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const formRef = useRef(null)
  const { question: tidy, errors } = checkQuestion(values)
  const shown = tried ? errors : {}
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    if (busy) return
    setProblem('')
    if (Object.keys(errors).length) {
      setTried(true)
      requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid=true]')?.focus())
      return
    }
    setBusy(true)
    const known = topics.find((t) => t.toLowerCase() === tidy.topic.toLowerCase())
    try {
      await onSave({ ...tidy, topic: known ?? tidy.topic })
    } catch (err) {
      setProblem(err.message)
      setBusy(false)
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="quiz-form" data-testid="question-form">
      <Field id="q-text" label="Question" as="textarea" rows={3} maxLength={500} value={values.text} onChange={set('text')} error={shown.text} />
      <div className="quiz-row">
        <Field id="q-topic" label="Topic" list="q-topics" maxLength={60} value={values.topic} onChange={set('topic')} error={shown.topic} />
        <Field id="q-difficulty" label="Difficulty" as="select" value={values.difficulty} onChange={set('difficulty')}>
          {DIFFICULTIES.map((d) => (
            <option key={d} value={d}>{NAMES[d]}</option>
          ))}
        </Field>
        <Field id="q-marks" label="Marks" inputMode="numeric" value={values.marks} onChange={set('marks')} hint="Empty: 5, 10 or 15 by difficulty" error={shown.marks} />
      </div>
      <datalist id="q-topics">
        {topics.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
      <fieldset className="quiz-options">
        <legend>Options: fill in 2 to 6 and mark the correct one</legend>
        {LETTERS.map((letter, i) => (
          <div key={letter} className="quiz-option-row">
            <input
              type="radio"
              name="q-answer"
              aria-label={`Option ${letter} is correct`}
              checked={values.answer === i}
              onChange={() => setValues((v) => ({ ...v, answer: i }))}
            />
            <span aria-hidden="true">{letter}</span>
            <input
              className="studio-input"
              aria-label={`Option ${letter}`}
              aria-invalid={i === 0 && Boolean(shown.options)}
              value={values.options[i]}
              onChange={(e) => setValues((v) => ({ ...v, options: v.options.map((o, n) => (n === i ? e.target.value : o)) }))}
            />
          </div>
        ))}
        <p className="quiz-help is-error">{shown.options || shown.answer}</p>
      </fieldset>
      {problem && <p className="quiz-problem" role="alert">{problem}</p>}
      <div className="quiz-actions">
        <Button type="submit" look="primary" disabled={busy}>{busy ? 'Saving…' : 'Save question'}</Button>
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}

function ImportPreview({ name, result, onAdd, onCancel }) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const { ready = [], problems = [], repeats = 0, error } = result
  async function add() {
    setBusy(true)
    setProblem('')
    try {
      await onAdd(ready)
    } catch (err) {
      setProblem(err.message)
      setBusy(false)
    }
  }
  return (
    <div data-testid="import-preview">
      <p className="quiz-summary">{name}</p>
      {error ? (
        <p className="quiz-problem" role="alert">{error}</p>
      ) : (
        <ul className="quiz-import">
          <li>{plural(ready.length, 'question')} ready to add</li>
          {repeats > 0 && <li>{plural(repeats, 'repeat')} skipped</li>}
          {problems.length > 0 && <li>{plural(problems.length, 'row')} with problems, not added:</li>}
          {problems.slice(0, 20).map(({ line, message }) => (
            <li key={line} className="is-error">Row {line}: {message}</li>
          ))}
          {problems.length > 20 && <li className="is-error">and {problems.length - 20} more</li>}
        </ul>
      )}
      {problem && <p className="quiz-problem" role="alert">{problem}</p>}
      <div className="quiz-actions">
        {ready.length > 0 && (
          <Button look="primary" disabled={busy} onClick={add}>
            {busy ? 'Adding…' : `Add ${plural(ready.length, 'question')}`}
          </Button>
        )}
        <Button onClick={onCancel}>{ready.length ? 'Cancel' : 'Back'}</Button>
      </div>
    </div>
  )
}

export default function QuestionBank({ supabase, bank, setBank, topics, notify }) {
  const [view, setView] = useState({ name: 'list' })
  const [search, setSearch] = useState('')
  const [topic, setTopic] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const [limit, setLimit] = useState(SHOWN)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef(null)
  const showList = () => setView({ name: 'list' })

  async function add(questions) {
    const added = await addQuestions(supabase, questions)
    setBank((all) => [...all, ...added])
    notify(`${plural(added.length, 'question')} added.`)
    showList()
  }

  async function attempt(work) {
    setProblem('')
    setBusy(true)
    try {
      await work()
    } catch (err) {
      setProblem(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function readFile(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    let result
    if (!/\.(csv|tsv|txt)$/i.test(file.name)) result = { error: 'Save the spreadsheet as CSV first, then choose that file.' }
    else if (file.size > 2_000_000) result = { error: 'This file is over 2 MB. Split it into smaller files.' }
    else {
      try {
        result = readSpreadsheet(decodeFile(await file.arrayBuffer()), bank)
      } catch {
        result = { error: 'This file could not be read.' }
      }
    }
    setView({ name: 'import', file: file.name, result })
  }

  function downloadTemplate() {
    const link = document.createElement('a')
    link.href = window.URL.createObjectURL(new Blob([TEMPLATE], { type: 'text/csv' }))
    link.download = 'question-template.csv'
    link.click()
    setTimeout(() => window.URL.revokeObjectURL(link.href), 1000)
  }

  if (view.name === 'form') {
    return (
      <QuestionForm
        question={view.question}
        topics={topics}
        onCancel={showList}
        onSave={async (question) => {
          if (!view.question) return add([question])
          const saved = await updateQuestion(supabase, view.question.id, question)
          setBank((all) => all.map((q) => (q.id === saved.id ? saved : q)))
          notify('Question saved.')
          return showList()
        }}
      />
    )
  }
  if (view.name === 'import') return <ImportPreview name={view.file} result={view.result} onAdd={add} onCancel={showList} />

  const words = search.trim().toLowerCase()
  const found = bank.filter(
    (q) =>
      (!topic || q.topic === topic) &&
      (!difficulty || q.difficulty === difficulty) &&
      (!words || [q.text, ...q.options].some((t) => t.toLowerCase().includes(words)))
  )

  return (
    <>
      <p className="quiz-summary" data-testid="bank-count">{plural(bank.length, 'question')} in the bank</p>
      <div className="quiz-actions">
        <Button look="primary" onClick={() => setView({ name: 'form' })}>Add question</Button>
        <Button onClick={() => fileRef.current.click()}>Import spreadsheet</Button>
        <Button onClick={downloadTemplate}>Download template</Button>
        <input ref={fileRef} type="file" accept=".csv,.tsv,.txt" hidden onChange={readFile} data-testid="import-file" />
      </div>
      {problem && <p className="quiz-problem" role="alert">{problem}</p>}

      {bank.length === 0 ? (
        <div className="quiz-empty">
          <p>Add questions one at a time, or fill in the template and import it. To try things out, start with the samples.</p>
          <Button disabled={busy} onClick={() => attempt(() => add(SAMPLE_QUESTIONS.map(({ id, ...q }) => q)))}>
            Add {SAMPLE_QUESTIONS.length} sample questions
          </Button>
        </div>
      ) : (
        <>
          <div className="quiz-row quiz-filters">
            <Field id="bank-search" label="Search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
            <Field id="bank-topic" label="Topic" as="select" value={topics.includes(topic) ? topic : ''} onChange={(e) => setTopic(e.target.value)}>
              <option value="">All topics</option>
              {topics.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Field>
            <Field id="bank-difficulty" label="Difficulty" as="select" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="">All difficulties</option>
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>{NAMES[d]}</option>
              ))}
            </Field>
          </div>
          <ul className="quiz-list">
            {found.slice(0, limit).map((q) => (
              <li key={q.id} data-testid="bank-question">
                <div className="quiz-question-top">
                  <p className="quiz-meta">{NAMES[q.difficulty]} / {q.topic} / {q.marks} marks</p>
                  <div className="quiz-actions">
                    <Button aria-label={`Edit: ${q.text}`} disabled={busy} onClick={() => setView({ name: 'form', question: q })}>Edit</Button>
                    <ConfirmButton
                      confirm="Confirm delete"
                      disabled={busy}
                      onConfirm={() =>
                        attempt(async () => {
                          await deleteQuestion(supabase, q.id)
                          setBank((all) => all.filter((other) => other.id !== q.id))
                          notify('Question deleted.')
                        })
                      }
                    >
                      Delete
                    </ConfirmButton>
                  </div>
                </div>
                <h3>{q.text}</h3>
                <p className="quiz-meta">Answer: {q.options[q.answer]}</p>
              </li>
            ))}
          </ul>
          {!found.length && <p className="quiz-summary">No questions match.</p>}
          {found.length > limit && (
            <Button className="quiz-more" onClick={() => setLimit(limit + SHOWN)}>Show more ({found.length - limit} left)</Button>
          )}
        </>
      )}
    </>
  )
}
