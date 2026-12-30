import React, { useEffect, useRef } from 'react'
import { cardsFor } from './cards'
import { statusOf } from './summary'
import StageHeader from './StageHeader'
import { createParticleSystem } from './particles'

export default function Dashboard({ admin, summary, onLogout, onOpen, onGo, cameFrom }) {
  const canvasRef = useRef(null)
  const openRef = useRef(null)
  const membersRef = useRef(null)

  useEffect(() => {
    // Coming back from another screen, the keyboard continues from the button that opened it.
    if (cameFrom) (cameFrom === 'members' ? membersRef : openRef).current?.focus()
    const sys = createParticleSystem(canvasRef.current)
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (e) => sys?.setReducedMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => {
      mq.removeEventListener('change', onChange)
      sys?.destroy()
    }
  }, [])

  return (
    <main className="studio-stage" data-testid="home">
      <canvas ref={canvasRef} className="studio-particles" aria-hidden="true" />
      <StageHeader admin={admin} onLogout={onLogout}>
        {admin.role === 'admin' && (
          <button
            ref={membersRef}
            type="button"
            className="studio-btn studio-btn-secondary"
            onClick={() => onOpen('members')}
            data-testid="open-members"
          >
            Members
          </button>
        )}
        <button
          ref={openRef}
          type="button"
          className="studio-btn studio-btn-danger"
          onClick={() => onOpen('cards')}
          data-testid="open-cards"
        >
          Main website updation
        </button>
      </StageHeader>
      <div className="stage-arena">
        <section className="home-panel">
          <h2>Dashboard</h2>
          <p className="home-lead">Pick one to start, or use the red button for the cards.</p>
          <ul className="home-list">
            {cardsFor(admin).map((card) => (
              <li key={card.id} style={{ '--card-accent': card.color }}>
                <button type="button" onClick={() => onGo(card.id)} data-testid={`go-${card.id}`}>
                  {card.icon}
                  <strong>{card.label}</strong>
                  <span>{summary ? statusOf(card.id, summary) : summary === null ? card.options.map((o) => o.label).join(' / ') : ''}</span>
                  <svg className="home-arrow" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 4l6 6-6 6" /></svg>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
