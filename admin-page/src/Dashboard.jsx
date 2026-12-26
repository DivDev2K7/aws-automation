import React, { useEffect, useRef } from 'react'
import { CARDS } from './cards'
import StageHeader from './StageHeader'
import { createParticleSystem } from './particles'

export default function Dashboard({ admin, onLogout, onOpenCards, focusButton }) {
  const canvasRef = useRef(null)
  const openRef = useRef(null)

  useEffect(() => {
    // Coming back from the cards, the keyboard continues from the button that opened them.
    if (focusButton) openRef.current?.focus()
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
        <button
          ref={openRef}
          type="button"
          className="studio-btn studio-btn-danger"
          onClick={onOpenCards}
          data-testid="open-cards"
        >
          Main website updation
        </button>
      </StageHeader>
      <div className="stage-arena">
        <section className="home-panel">
          <h2>Dashboard</h2>
          <p className="home-lead">Use the red button to update the main website. You can work on:</p>
          <ul className="home-list">
            {CARDS.map((card) => (
              <li key={card.id} style={{ '--card-accent': card.color }}>
                {card.icon}
                <strong>{card.label}</strong>
                <span>{card.options.map((o) => o.label + (o.tba ? ' (TBA)' : '')).join(' / ')}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
