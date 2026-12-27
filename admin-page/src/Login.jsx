import React, { useEffect, useRef, useState } from 'react'

const GOOGLE = 'https://accounts.google.com/gsi/client'

// Google draws its own button; it hands back a signed note that our server checks.
function GoogleButton({ clientId, onCredential }) {
  const holder = useRef(null)
  const callback = useRef(onCredential)
  callback.current = onCredential
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    const draw = () => {
      if (!active) return
      const google = window.google.accounts.id
      google.initialize({ client_id: clientId, callback: ({ credential }) => active && callback.current(credential) })
      google.renderButton(holder.current, { theme: 'filled_black', size: 'large', text: 'continue_with', width: 280 })
    }
    if (window.google?.accounts?.id) draw()
    else {
      const script = document.createElement('script')
      script.src = GOOGLE
      script.async = true
      script.onload = draw
      script.onerror = () => {
        script.remove()
        if (active) setFailed(true)
      }
      document.head.append(script)
    }
    return () => {
      active = false
    }
  }, [clientId])

  if (failed) return <p className="studio-status studio-status--error">Google login did not load. Check your connection and refresh the page.</p>
  return <div ref={holder} className="login-google" data-testid="login-google" />
}

function GoogleLogoSvg() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.87-3a7.17 7.17 0 0 1-10.67-3.76H1.41v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.41 14.34a7.21 7.21 0 0 1 0-4.68v-3.1H1.41a12 12 0 0 0 0 10.88l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0A12 12 0 0 0 1.41 6.56l4 3.1A7.16 7.16 0 0 1 12 4.75Z" />
    </svg>
  )
}

// `practice` lists made-up people and only exists in `npm run demo`.
export default function Login({ googleClientId, practice, busy, error, onLogin }) {
  const [dummyNotice, setDummyNotice] = useState('')
  const shownError = error || dummyNotice

  return (
    <>
      <p className="login-lead">
        {practice
          ? 'Sign in to manage quizzes, blogs, gallery photos, and events.'
          : 'Use the Google account the club has on its member list.'}
      </p>
      {practice ? (
        <button
          type="button"
          className="studio-btn login-google-dummy"
          disabled={busy}
          onClick={() => setDummyNotice('Google login is not connected yet. Use Any login for now.')}
          data-testid="login-google-dummy"
        >
          <GoogleLogoSvg />
          <span>Continue with Google</span>
        </button>
      ) : (
        <GoogleButton clientId={googleClientId} onCredential={(credential) => onLogin({ credential })} />
      )}
      <p className={'studio-status' + (shownError ? ' studio-status--error' : '')} role="alert" data-testid="login-error">
        {busy ? 'Logging in…' : shownError}
      </p>
    </>
  )
}

export function AnyLoginMenu({ practice, busy, onLogin }) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)
  const btnRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false)
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setOpen(false)
        btnRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  if (!practice) return null

  return (
    <div ref={wrapRef} className="any-login-wrap">
      {open && (
        <div className="any-login-menu" role="menu" aria-label="Practice logins">
          {practice.map((role) => (
            <button
              key={role}
              type="button"
              role="menuitem"
              className="studio-btn studio-btn-secondary any-login-item"
              disabled={busy}
              onClick={() => {
                setOpen(false)
                onLogin({ practice: role })
              }}
              data-testid={`login-${role}`}
            >
              {role[0].toUpperCase() + role.slice(1)}
            </button>
          ))}
        </div>
      )}
      <button
        ref={btnRef}
        type="button"
        className="studio-btn studio-btn-danger any-login-btn"
        aria-expanded={open}
        aria-haspopup="menu"
        disabled={busy}
        onClick={() => setOpen((v) => !v)}
        data-testid="any-login"
      >
        Any login
      </button>
    </div>
  )
}
