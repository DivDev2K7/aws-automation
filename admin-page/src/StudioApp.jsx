import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import CardStage from './CardStage'
import Dashboard from './Dashboard'
import QuizBuilder, { NEW_QUIZ, chooseType } from './quiz/QuizBuilder'
import './studio.css'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.trim()
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

function isNetworkError(err) {
  if (!err) return false
  const msg = String(err.message || err).toLowerCase()
  return (
    err.name === 'AuthRetryableFetchError' ||
    err.status === 0 ||
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('fetch')
  )
}

function clearSavedSupabaseSession() {
  try {
    const keysToRemove = []
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i)
      if (k && ((k.startsWith('sb-') && k.includes('-auth-token')) || k === 'supabase.auth.token')) {
        keysToRemove.push(k)
      }
    }
    keysToRemove.forEach((k) => window.localStorage.removeItem(k))
  } catch {
    // Ignore storage errors if unavailable.
  }
}

// What a signed-in admin sees: the dashboard, the four cards opened from its red button, or a card's own screen.
function Workspace({ supabase, admin, onLogout }) {
  const [view, setView] = useState('home')
  const cameBack = useRef(false)
  // Kept here so going back to the cards does not lose a half-made quiz.
  const [quizDraft, setQuizDraft] = useState(NEW_QUIZ)
  if (view === 'quiz') {
    return (
      <QuizBuilder
        supabase={supabase}
        admin={admin}
        draft={quizDraft}
        setDraft={setQuizDraft}
        onBack={() => setView('cards')}
        onLogout={onLogout}
      />
    )
  }
  if (view === 'cards') {
    return (
      <CardStage
        admin={admin}
        onLogout={onLogout}
        onExit={() => {
          cameBack.current = true
          setView('home')
        }}
        onChoose={(option) => {
          setQuizDraft((draft) => chooseType(draft, option.toLowerCase()))
          setView('quiz')
        }}
      />
    )
  }
  return (
    <Dashboard admin={admin} onLogout={onLogout} onOpenCards={() => setView('cards')} focusButton={cameBack.current} />
  )
}

export default function StudioApp() {
  const supabase = useMemo(() => {
    if (!SUPABASE_URL || !SUPABASE_KEY) return null
    return createClient(SUPABASE_URL, SUPABASE_KEY)
  }, [])

  const [checkingSession, setCheckingSession] = useState(Boolean(supabase))
  const [admin, setAdmin] = useState(null)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loggingIn, setLoggingIn] = useState(false)
  const [loginError, setLoginError] = useState('')

  const authEpochRef = useRef(0)

  async function verifyAdmin(user, epoch) {
    if (!supabase || !user) return false
    try {
      const { data: adminRow, error: adminErr } = await supabase
        .from('admins')
        .select('user_id, name')
        .eq('user_id', user.id)
        .maybeSingle()

      if (authEpochRef.current !== epoch) return false

      if (adminErr) {
        setLoginError(
          isNetworkError(adminErr)
            ? 'Could not connect to Supabase. Please check your connection and try again.'
            : 'Something went wrong. Please try again.'
        )
        setAdmin(null)
        return false
      }

      if (!adminRow) {
        await supabase.auth.signOut().catch(() => {})
        clearSavedSupabaseSession()
        if (authEpochRef.current !== epoch) return false
        setAdmin(null)
        setLoginError('This account does not have admin access.')
        return false
      }

      setAdmin(adminRow)
      setLoginError('')
      return true
    } catch (err) {
      if (authEpochRef.current !== epoch) return false
      setLoginError(
        isNetworkError(err)
          ? 'Could not connect to Supabase. Please check your connection and try again.'
          : 'Something went wrong. Please try again.'
      )
      setAdmin(null)
      return false
    }
  }

  useEffect(() => {
    if (!supabase) return
    let active = true
    const epoch = authEpochRef.current

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active || authEpochRef.current !== epoch) return
        const sessionUser = data?.session?.user
        if (sessionUser) {
          await verifyAdmin(sessionUser, epoch)
        }
      })
      .catch(() => {
        if (active && authEpochRef.current === epoch) setAdmin(null)
      })
      .finally(() => {
        if (active && authEpochRef.current === epoch) setCheckingSession(false)
      })

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return
      if (event === 'SIGNED_OUT' || !session?.user) {
        setAdmin(null)
      }
    })

    return () => {
      active = false
      listener?.subscription?.unsubscribe()
    }
  }, [supabase])

  async function handleLogin(e) {
    e.preventDefault()
    if (!supabase || loggingIn) return
    const epoch = ++authEpochRef.current
    setLoggingIn(true)
    setLoginError('')

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (authEpochRef.current !== epoch) return

      if (error) {
        if (isNetworkError(error)) {
          setLoginError('Could not connect to Supabase. Please check your connection and try again.')
        } else {
          setLoginError('Email or password is incorrect.')
        }
        return
      }

      if (data?.user) {
        await verifyAdmin(data.user, epoch)
      }
    } catch (err) {
      if (authEpochRef.current !== epoch) return
      if (isNetworkError(err)) {
        setLoginError('Could not connect to Supabase. Please check your connection and try again.')
      } else {
        setLoginError('Email or password is incorrect.')
      }
    } finally {
      if (authEpochRef.current === epoch) {
        setLoggingIn(false)
      }
    }
  }

  async function handleLogout() {
    const epoch = ++authEpochRef.current
    let needsReload = false
    if (supabase) {
      try {
        const result = await Promise.race([
          supabase.auth.signOut(),
          new Promise((resolve) => setTimeout(() => resolve({ error: new Error('timeout') }), 2500)),
        ])
        if (result?.error) {
          needsReload = true
        }
      } catch {
        needsReload = true
      }
    }
    clearSavedSupabaseSession()
    if (needsReload) {
      window.location.reload()
      return
    }
    if (authEpochRef.current !== epoch) return
    setAdmin(null)
    setPassword('')
  }

  if (!supabase) {
    return (
      <main className="studio-shell">
        <section className="studio-card">
          <p className="studio-eyebrow">AWS SBG VIT Vellore</p>
          <h1>AWS SBG Studio</h1>
          <p className="studio-status studio-status--error" role="alert">
            Supabase is not set up yet
          </p>
        </section>
      </main>
    )
  }

  if (checkingSession) {
    return (
      <main className="studio-shell">
        <section className="studio-card">
          <p className="studio-eyebrow">AWS SBG VIT Vellore</p>
          <h1>AWS SBG Studio</h1>
          <p className="studio-status" role="status" aria-live="polite">
            Checking session…
          </p>
        </section>
      </main>
    )
  }

  if (!admin) {
    return (
      <main className="studio-shell">
        <section className="studio-card">
          <p className="studio-eyebrow">AWS SBG VIT Vellore</p>
          <h1>AWS SBG Studio</h1>
          <form onSubmit={handleLogin} noValidate>
            <div className="studio-field">
              <label htmlFor="studio-email">Email</label>
              <input
                id="studio-email"
                className="studio-input"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                data-testid="login-email"
              />
            </div>
            <div className="studio-field">
              <label htmlFor="studio-password">Password</label>
              <input
                id="studio-password"
                className="studio-input"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                data-testid="login-password"
              />
            </div>
            <button
              type="submit"
              className="studio-btn studio-btn-primary"
              disabled={loggingIn}
              data-testid="login-submit"
            >
              {loggingIn ? 'Logging in…' : 'Log in'}
            </button>
            <p
              className="studio-status studio-status--error"
              role="alert"
              aria-live="assertive"
              data-testid="login-error"
            >
              {loginError}
            </p>
          </form>
        </section>
      </main>
    )
  }

  return <Workspace supabase={supabase} admin={admin} onLogout={handleLogout} />
}
