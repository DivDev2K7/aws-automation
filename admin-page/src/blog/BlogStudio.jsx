import React, { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import StageHeader from '../StageHeader'
import { Button, ConfirmButton, Field } from '../quiz/parts'
import Editor from './Editor'

const TABS = [['write', 'Write'], ['all', 'All blogs']]
const when = (b) => new Date(b.updated ?? b.date).toLocaleDateString('en-IN', { dateStyle: 'medium' })
const version = (saved) => `/blogs/${saved.slug}?version=${encodeURIComponent(saved.version)}`

// `values` is what is on screen, `saved` is the server's copy, `dirty` means they differ.
// `opened` changes when a different blog is opened, not when this one is saved: the writing area then starts afresh.
let opened = 0
export const newBlog = (author) => ({
  values: { title: '', dek: '', author, topic: '', tags: '', image: '', imageAlt: '', body: [] },
  opened: ++opened,
  saved: null,
  dirty: false,
})
const fromSaved = (saved) => ({
  values: { image: '', imageAlt: '', ...saved.content, tags: saved.content.tags.join(', ') },
  opened: ++opened,
  saved,
  dirty: false,
})

function AllBlogs({ blogs, unsaved, busy, onOpen }) {
  const [search, setSearch] = useState('')
  const words = search.trim().toLowerCase()
  const found = blogs.filter((b) => !words || `${b.title} ${b.author}`.toLowerCase().includes(words))
  return (
    <>
      <Field id="blog-search" label="Search by title or author" type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
      <ul className="quiz-list">
        {found.map((b) => (
          <li key={b.slug} data-testid="blog-row">
            <div className="quiz-question-top">
              <h3>{b.title}</h3>
              <ConfirmButton skip={!unsaved} confirm="Lose unsaved blog?" disabled={busy} aria-label={unsaved ? undefined : `Edit: ${b.title}`} onConfirm={() => onOpen(b.slug)}>Edit</ConfirmButton>
            </div>
            <p className="quiz-meta">{[b.live ? (b.changed ? 'On the website, changes not published' : 'On the website') : b.original ? 'Original on the website, your draft not published' : 'Draft', b.author, when(b)].filter(Boolean).join(' / ')}</p>
          </li>
        ))}
      </ul>
      {!found.length && <p className="quiz-summary">No blogs match.</p>}
    </>
  )
}

export default function BlogStudio({ admin, start, draft, setDraft, onBack, onLogout }) {
  const [tab, setTab] = useState(start)
  const [list, setList] = useState(null) // { topics, blogs }
  const [listProblem, setListProblem] = useState('')
  const [round, setRound] = useState(0)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [message, setMessage] = useState('')
  const timer = useRef(0)
  const headingRef = useRef(null)

  useEffect(() => {
    let active = true
    api('GET', '/blogs').then(
      (found) => active && setList(found),
      (error) => active && setListProblem(error.message)
    )
    return () => {
      active = false
    }
  }, [round])
  useEffect(() => {
    window.scrollTo(0, 0)
    headingRef.current?.focus({ preventScroll: true })
  }, [tab, draft.saved?.slug])
  useEffect(() => () => clearTimeout(timer.current), [])
  // Closing the browser tab with unsaved writing asks first.
  useEffect(() => {
    if (!draft.dirty) return
    const ask = (e) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [draft.dirty])

  function notify(text) {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = setTimeout(() => setMessage(''), 4000)
  }
  const update = (change) => {
    setProblem('')
    setDraft((d) => ({ ...d, dirty: true, values: { ...d.values, ...(typeof change === 'function' ? change(d.values) : change) } }))
  }
  async function attempt(work) {
    setBusy(true)
    setProblem('')
    try {
      await work()
    } catch (error) {
      setProblem(error.message)
    } finally {
      setBusy(false)
    }
  }

  const open = (slug) =>
    attempt(async () => {
      setDraft(fromSaved(await api('GET', `/blogs/${slug}`)))
      setTab('write')
    })
  const save = (action, content) =>
    attempt(async () => {
      const { saved } = draft
      const now = saved?.version
        ? await api('PATCH', version(saved), { action, content })
        : await api('POST', '/blogs', { action, content, slug: saved?.slug })
      setDraft((d) => ({ ...fromSaved(now), opened: d.opened }))
      setRound((r) => r + 1)
      notify(action === 'publish' ? 'Published on the website.' : 'Draft saved.')
    })
  const remove = (how) =>
    attempt(async () => {
      const { saved } = draft
      if (how === 'unpublish') {
        const now = await api('PATCH', version(saved), { action: 'unpublish' })
        setDraft((d) => ({ ...d, saved: now }))
        notify('Taken off the website.')
      } else {
        await api('DELETE', version(saved))
        setList((l) => ({ ...l, blogs: l.blogs.filter((b) => b.slug !== saved.slug) }))
        setDraft(saved.original ? fromSaved(await api('GET', `/blogs/${saved.slug}`)) : newBlog(admin.name))
        if (!saved.original) setTab('all')
        notify(saved.original ? 'Back to the original.' : 'Blog deleted.')
      }
      setRound((r) => r + 1)
    })

  return (
    <main className="studio-stage" data-testid="blog-studio">
      <StageHeader admin={admin} onLogout={onLogout} busy={busy}>
        <Button onClick={onBack} disabled={busy} data-testid="to-cards">All cards</Button>
      </StageHeader>
      <section className={'quiz-panel' + (tab === 'write' ? ' is-writing' : '')}>
        <nav className="quiz-tabs" aria-label="Blog">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} disabled={busy} onClick={() => { setProblem(''); setTab(id) }}>
              {label}
            </button>
          ))}
        </nav>
        <h2 ref={headingRef} tabIndex={-1}>{tab === 'all' ? 'All blogs' : draft.saved ? 'Edit blog' : 'New blog'}</h2>
        {listProblem ? (
          <div className="quiz-problem" role="alert">
            <p>{listProblem}</p>
            <Button onClick={() => { setListProblem(''); setRound(round + 1) }}>Try again</Button>
          </div>
        ) : !list ? (
          <p className="quiz-summary" role="status">Loading blogs…</p>
        ) : tab === 'all' ? (
          <>
            <AllBlogs blogs={list.blogs} unsaved={draft.dirty} busy={busy} onOpen={open} />
            {problem && <p className="quiz-problem" role="alert">{problem}</p>}
          </>
        ) : (
          <Editor
            key={draft.opened}
            draft={draft}
            topics={list.topics}
            busy={busy}
            problem={problem}
            setProblem={setProblem}
            update={update}
            onSave={save}
            onRemove={remove}
            onNew={() => setDraft(newBlog(admin.name))}
          />
        )}
      </section>
      <p className={'quiz-message' + (message ? ' is-shown' : '')} role="status" data-testid="blog-message">{message}</p>
    </main>
  )
}
