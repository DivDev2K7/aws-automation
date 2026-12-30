import React, { useEffect, useRef, useState } from 'react'
import { api } from './api'
import BlogStudio, { newBlog } from './blog/BlogStudio'
import CardStage from './CardStage'
import Dashboard from './Dashboard'
import EventStudio, { newEvent } from './events/EventStudio'
import GalleryStudio from './gallery/GalleryStudio'
import Brand from './Brand'
import Login from './Login'
import { Menu } from './StageHeader'
import Members from './Members'
import QuizBuilder, { NEW_QUIZ, chooseType } from './quiz/QuizBuilder'
import '@fontsource-variable/outfit'
import './studio.css'

// Set when someone logs out and cleared when they log in, so a log out that never reached the server still counts here.
const LEFT = 'studio-logged-out'
const store = {
  get: () => { try { return localStorage.getItem(LEFT) } catch { return null } },
  set: () => { try { localStorage.setItem(LEFT, '1') } catch {} },
  clear: () => { try { localStorage.removeItem(LEFT) } catch {} },
}
// Given up on after 2.5 seconds; a late reply is then ignored and cannot end a newer login.
const sendLogout = () => api('POST', '/logout', {}, AbortSignal.timeout(2500))

const SCREENS = { 'create-quiz': 'quiz', 'upload-blog': 'blog', 'gallery-updation': 'gallery', 'showcase-event': 'events' }

// What a logged-in person sees: the dashboard, the cards opened from its red button, or a screen of its own.
function Workspace({ admin, onLogout }) {
  const [view, setView] = useState('home')
  const cameFrom = useRef(null)
  // Kept here so going back to the cards does not lose a half-made quiz, blog or event.
  const [quizDraft, setQuizDraft] = useState(NEW_QUIZ)
  const [blogDraft, setBlogDraft] = useState(() => newBlog(admin.name))
  const [blogTab, setBlogTab] = useState('write')
  const [eventDraft, setEventDraft] = useState(() => newEvent(true))
  const [eventTab, setEventTab] = useState('write')
  const [galleryTab, setGalleryTab] = useState('wall')
  const [summary, setSummary] = useState() // undefined while loading, null if it could not be loaded
  const overview = view === 'home' || view === 'cards'
  useEffect(() => {
    if (!overview) return
    let active = true
    api('GET', '/summary').then((s) => active && setSummary(s), () => active && setSummary((old) => old ?? null))
    return () => {
      active = false
    }
  }, [overview])
  // Straight to a job, from the dashboard or the menu. Unfinished writing is opened again; otherwise the list of what exists.
  const go = (id) => {
    if (id === 'home') return goHome('cards')
    if (id === 'upload-blog') setBlogTab(blogDraft.dirty ? 'write' : 'all')
    if (id === 'showcase-event') setEventTab(eventDraft.dirty ? 'write' : 'all')
    if (id === 'gallery-updation') setGalleryTab('wall')
    setView(SCREENS[id])
  }
  const withMenu = (screen) => <Menu.Provider value={{ current: Object.keys(SCREENS).find((id) => SCREENS[id] === view), go }}>{screen}</Menu.Provider>
  const goHome = (from) => {
    cameFrom.current = from
    setView('home')
  }
  if (view === 'quiz') {
    return withMenu(<QuizBuilder admin={admin} draft={quizDraft} setDraft={setQuizDraft} onBack={() => setView('cards')} onLogout={onLogout} />)
  }
  if (view === 'blog') {
    return withMenu(<BlogStudio admin={admin} start={blogTab} draft={blogDraft} setDraft={setBlogDraft} onBack={() => setView('cards')} onLogout={onLogout} />)
  }
  if (view === 'gallery') return withMenu(<GalleryStudio admin={admin} start={galleryTab} onBack={() => setView('cards')} onLogout={onLogout} />)
  if (view === 'events') {
    return withMenu(<EventStudio admin={admin} start={eventTab} draft={eventDraft} setDraft={setEventDraft} onBack={() => setView('cards')} onLogout={onLogout} />)
  }
  if (view === 'members') return <Members admin={admin} onBack={() => goHome('members')} onLogout={onLogout} />
  if (view === 'cards') {
    return (
      <CardStage
        admin={admin}
        summary={summary}
        onLogout={onLogout}
        onExit={() => goHome('cards')}
        onChoose={(option, card) => {
          if (card === 'upload-blog') {
            // "New blog" starts afresh, unless there is unsaved writing to come back to.
            if (option === 'New blog') setBlogDraft((d) => (d.dirty ? d : newBlog(admin.name)))
            setBlogTab(option === 'New blog' ? 'write' : 'all')
            setView('blog')
            return
          }
          if (card === 'gallery-updation') {
            setGalleryTab(option === 'Tiles' ? 'wall' : 'add')
            setView('gallery')
            return
          }
          if (card === 'showcase-event') {
            const add = option !== 'Edit an event'
            if (add) setEventDraft((d) => (d.dirty ? d : newEvent(option === 'Online')))
            setEventTab(add ? 'write' : 'all')
            setView('events')
            return
          }
          setQuizDraft((draft) => chooseType(draft, option.toLowerCase()))
          setView('quiz')
        }}
      />
    )
  }
  return <Dashboard admin={admin} summary={summary} onLogout={onLogout} onOpen={setView} onGo={go} cameFrom={cameFrom.current} />
}

export default function StudioApp() {
  const [session, setSession] = useState(null) // { person, googleClientId, practice }
  const [problem, setProblem] = useState('')
  const [round, setRound] = useState(0)
  const [busy, setBusy] = useState(false)
  const [loginError, setLoginError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      const left = store.get()
      if (left) await sendLogout().then(store.clear, () => {})
      const found = await api('GET', '/session')
      if (active) setSession(left ? { ...found, person: null } : found)
    }
    load().catch((error) => active && setProblem(error.message))
    return () => {
      active = false
    }
  }, [round])

  async function logIn(details) {
    setBusy(true)
    setLoginError('')
    try {
      const { person } = await api('POST', '/login', details)
      store.clear()
      setSession((s) => ({ ...s, person }))
    } catch (error) {
      setLoginError(error.message)
    } finally {
      setBusy(false)
    }
  }

  function logOut() {
    store.set()
    setLoginError('')
    setSession((s) => ({ ...s, person: null }))
    sendLogout().then(store.clear, () => {})
  }

  if (session?.person) return <Workspace admin={session.person} onLogout={logOut} />
  return (
    <main className="studio-shell">
      <section className="studio-card">
        <Brand />
        <h1>AWS SBG Studio</h1>
        {session ? (
          <Login {...session} busy={busy} error={loginError} onLogin={logIn} />
        ) : problem ? (
          <>
            <p className="studio-status studio-status--error" role="alert">{problem}</p>
            <button type="button" className="studio-btn studio-btn-secondary" onClick={() => { setProblem(''); setRound(round + 1) }}>
              Try again
            </button>
          </>
        ) : (
          <p className="studio-status" role="status">Checking session…</p>
        )}
      </section>
    </main>
  )
}
