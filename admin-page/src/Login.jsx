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

// `practice` lists made-up people and only exists in `npm run demo`.
export default function Login({ googleClientId, practice, busy, error, onLogin }) {
  return (
    <>
      <p className="login-lead">{practice ? 'Practice mode. Choose who to log in as.' : 'Use the Google account the club has on its member list.'}</p>
      {practice ? (
        <div className="login-practice">
          {practice.map((role) => (
            <button key={role} type="button" className="studio-btn studio-btn-secondary" disabled={busy} onClick={() => onLogin({ practice: role })} data-testid={`login-${role}`}>
              {role[0].toUpperCase() + role.slice(1)}
            </button>
          ))}
        </div>
      ) : (
        <GoogleButton clientId={googleClientId} onCredential={(credential) => onLogin({ credential })} />
      )}
      <p className={'studio-status' + (error ? ' studio-status--error' : '')} role="alert" data-testid="login-error">
        {busy ? 'Logging in…' : error}
      </p>
    </>
  )
}
