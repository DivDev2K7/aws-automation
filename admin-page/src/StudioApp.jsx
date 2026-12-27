import React, { useEffect, useRef, useState } from 'react'
import { api } from './api'
import BlogStudio, { newBlog } from './blog/BlogStudio'
import CardStage from './CardStage'
import Dashboard from './Dashboard'
import EventStudio, { newEvent } from './events/EventStudio'
import GalleryStudio from './gallery/GalleryStudio'
import { StudioMarkSvg } from './icons'
import Login, { AnyLoginMenu } from './Login'
import Members from './Members'
import QuizBuilder, { NEW_QUIZ, chooseType } from './quiz/QuizBuilder'
import StudioShell from './StudioShell'
import { ThemeToggle } from './theme'
import './studio.css'
import './login-cards.css'
import './editors.css'

// Set when someone logs out and cleared when they log in, so a log out that never reached the server still counts here.
const LEFT = 'studio-logged-out'
const store = {
  get: () => { try { return localStorage.getItem(LEFT) } catch { return null } },
  set: () => { try { localStorage.setItem(LEFT, '1') } catch {} },
  clear: () => { try { localStorage.removeItem(LEFT) } catch {} },
}
// Given up on after 2.5 seconds; a late reply is then ignored and cannot end a newer login.
const sendLogout = () => api('POST', '/logout', {}, AbortSignal.timeout(2500))

// What a logged-in person sees: the shared shell around the dashboard and editors, or the full-screen cards.
function Workspace({ admin, onLogout }) {
  const [view, setView] = useState('home')
  const [screenBusy, setScreenBusy] = useState(false)
  const cameFrom = useRef(null)
  // Kept here so moving across sections or back to the cards never loses unsaved work.
  const [quizDraft, setQuizDraft] = useState(NEW_QUIZ)
  const [blogDraft, setBlogDraft] = useState(() => newBlog(admin.name))
  const [blogTab, setBlogTab] = useState('write')
  const [eventDraft, setEventDraft] = useState(() => newEvent(true))
  const [eventTab, setEventTab] = useState('write')
  const [galleryTab, setGalleryTab] = useState('wall')
  const [galleryReady, setGalleryReady] = useState([])
  const [days, setDays] = useState(30)
  const leaveMessageRef = useRef('')
  const [leavePrompt, setLeavePrompt] = useState(null)

  const setLeaveGuard = (msg) => {
    leaveMessageRef.current = msg || ''
  }

  const attemptLeave = (action) => {
    const message = leaveMessageRef.current
    if (!message) {
      action()
      return
    }
    setLeavePrompt({
      message,
      onCancel: () => setLeavePrompt(null),
      onConfirm: () => {
        setLeavePrompt(null)
        leaveMessageRef.current = ''
        action()
      },
    })
  }

  const goHome = (from) => {
    cameFrom.current = from
    leaveMessageRef.current = ''
    setLeavePrompt(null)
    setScreenBusy(false)
    setView('home')
  }

  const navigate = (next) => {
    if (screenBusy || next === view) return
    attemptLeave(() => {
      leaveMessageRef.current = ''
      setLeavePrompt(null)
      if (next === 'home') {
        goHome(view === 'members' ? 'members' : view === 'cards' ? 'cards' : null)
        return
      }
      setScreenBusy(false)
      setView(next)
    })
  }

  if (view === 'cards') {
    return (
      <CardStage
        admin={admin}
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

  let content
  if (view === 'quiz') {
    content = (
      <QuizBuilder
        draft={quizDraft}
        setDraft={setQuizDraft}
        onBack={() => navigate('cards')}
        onBusyChange={setScreenBusy}
        onLeaveGuard={setLeaveGuard}
      />
    )
  } else if (view === 'blog') {
    content = (
      <BlogStudio
        admin={admin}
        start={blogTab}
        draft={blogDraft}
        setDraft={setBlogDraft}
        onBack={() => navigate('cards')}
        onBusyChange={setScreenBusy}
      />
    )
  } else if (view === 'gallery') {
    content = (
      <GalleryStudio
        start={galleryTab}
        ready={galleryReady}
        setReady={setGalleryReady}
        onBack={() => navigate('cards')}
        onBusyChange={setScreenBusy}
        onLeaveGuard={setLeaveGuard}
      />
    )
  } else if (view === 'events') {
    content = (
      <EventStudio
        start={eventTab}
        draft={eventDraft}
        setDraft={setEventDraft}
        onBack={() => navigate('cards')}
        onBusyChange={setScreenBusy}
      />
    )
  } else if (view === 'members') {
    content = <Members onBack={() => goHome('members')} />
  } else {
    content = (
      <Dashboard
        admin={admin}
        days={days}
        onDaysChange={setDays}
        onOpen={(target) => {
          if (target === 'cards' || target === 'members') cameFrom.current = target
          setView(target)
        }}
        cameFrom={cameFrom.current}
      />
    )
  }

  return (
    <StudioShell
      admin={admin}
      view={view}
      days={days}
      onDaysChange={setDays}
      navDisabled={screenBusy}
      onNavigate={navigate}
      onLogout={() => attemptLeave(onLogout)}
      leavePrompt={leavePrompt}
    >
      {content}
    </StudioShell>
  )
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
      <header className="login-topbar">
        <div className="login-brand">
          <span className="rail-mark"><StudioMarkSvg /></span>
          <span>AWS SBG <i>/</i> VIT Vellore</span>
        </div>
        <ThemeToggle className="login-theme-btn" />
      </header>
      <section className="login-stage">
        <h1 className="login-mast">Studio</h1>
        <div className="login-box">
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
        </div>
      </section>
      {session?.practice && (
        <AnyLoginMenu practice={session.practice} busy={busy} onLogin={logIn} />
      )}
    </main>
  )
}
