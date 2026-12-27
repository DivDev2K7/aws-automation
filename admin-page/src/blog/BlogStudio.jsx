import React, { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { CardsIcon } from '../icons'
import { Button, ConfirmButton, Field, Toast, plural } from '../quiz/parts'
import Editor, { newBlock } from './Editor'

const TABS = [['write', 'Write'], ['all', 'All blogs']]
const when = (b) => new Date(b.updated ?? b.date).toLocaleDateString('en-IN', { dateStyle: 'medium' })
const version = (saved) => `/blogs/${saved.slug}?version=${encodeURIComponent(saved.version)}`

// `values` is what is on screen, `saved` is the server's copy, `dirty` means they differ.
export const newBlog = (author) => ({
  values: { title: '', dek: '', author, topic: '', tags: '', image: '', imageAlt: '', body: [newBlock('text')] },
  saved: null,
  dirty: false,
})
const fromSaved = (saved) => ({
  values: { image: '', imageAlt: '', ...saved.content, tags: saved.content.tags.join(', '), body: saved.content.body.map((b) => newBlock(b.type, b)) },
  saved,
  dirty: false,
})

function AllBlogs({ blogs, unsaved, busy, onOpen, onWriteNew }) {
  const [search, setSearch] = useState('')
  const words = search.trim().toLowerCase()
  const found = blogs.filter((b) => !words || `${b.title} ${b.author}`.toLowerCase().includes(words))

  if (blogs.length === 0) {
    return (
      <div className="studio-list-empty">
        <h3>No blogs yet</h3>
        <p>Start a new blog to write and publish stories for the website.</p>
        <Button look="primary" onClick={onWriteNew}>Write a blog</Button>
      </div>
    )
  }

  return (
    <div className="studio-list-shell">
      <div className="studio-list-toolbar">
        <Field
          id="blog-search"
          label="Search by title or author"
          type="search"
          wrapperClassName="quiz-field--search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <p className="studio-list-count">{plural(found.length, 'blog')}</p>
      </div>
      {found.length === 0 ? (
        <div className="studio-list-empty">
          <p>No blogs match.</p>
        </div>
      ) : (
        <ul className="studio-list-rows">
          {found.map((b) => {
            const statusText = b.live
              ? (b.changed ? 'Changes not published' : '')
              : b.original
                ? 'Original on the website, your draft not published'
                : ''
            return (
              <li key={b.slug} className="studio-list-row" data-testid="blog-row">
                <div className="studio-list-main">
                  <div className="studio-list-title-line">
                    <h3>{b.title}</h3>
                    <span className={'studio-badge' + (b.live ? (b.changed ? ' studio-badge--warn' : ' studio-badge--live') : '')}>
                      {b.live ? (b.changed ? 'Live · Edited' : 'Live') : 'Draft'}
                    </span>
                  </div>
                  <p className="quiz-meta">{[statusText, b.author, when(b)].filter(Boolean).join(' / ')}</p>
                </div>
                <div className="studio-list-actions">
                  <ConfirmButton
                    className="studio-btn-compact"
                    skip={!unsaved}
                    confirm="Lose unsaved blog?"
                    disabled={busy}
                    aria-label={unsaved ? undefined : `Edit: ${b.title}`}
                    onConfirm={() => onOpen(b.slug)}
                  >
                    Edit
                  </ConfirmButton>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export default function BlogStudio({ admin, start, draft, setDraft, onBack, onBusyChange }) {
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
    onBusyChange?.(busy)
  }, [busy, onBusyChange])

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
      setDraft(fromSaved(now))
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
    <div className="studio-page" data-testid="blog-studio">
      <nav className="studio-tabs" aria-label="Blog">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} disabled={busy} onClick={() => { setProblem(''); setTab(id) }}>
            {label}
          </button>
        ))}
      </nav>
      <div className="studio-page-head">
        <h2 ref={headingRef} tabIndex={-1}>{tab === 'all' ? 'All blogs' : draft.saved ? 'Edit blog' : 'New blog'}</h2>
        <Button look="quiet" onClick={onBack} disabled={busy} data-testid="to-cards">
          <CardsIcon />
          <span>All cards</span>
        </Button>
      </div>
      {listProblem ? (
        <div className="quiz-problem" role="alert">
          <p>{listProblem}</p>
          <Button onClick={() => { setListProblem(''); setRound(round + 1) }}>Try again</Button>
        </div>
      ) : !list ? (
        <p className="quiz-summary" role="status">Loading blogs…</p>
      ) : tab === 'all' ? (
        <>
          <AllBlogs blogs={list.blogs} unsaved={draft.dirty} busy={busy} onOpen={open} onWriteNew={() => setTab('write')} />
          {problem && <p className="quiz-problem" role="alert">{problem}</p>}
        </>
      ) : (
        <Editor
          key={draft.saved?.slug ?? 'new'}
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
      <Toast message={message} testId="blog-message" />
    </div>
  )
}
