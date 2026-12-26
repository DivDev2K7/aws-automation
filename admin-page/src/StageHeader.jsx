import React from 'react'

export default function StageHeader({ admin, onLogout, children }) {
  return (
    <header className="stage-header">
      <div className="stage-brand">
        <p className="studio-eyebrow">AWS SBG VIT Vellore</p>
        <h1>AWS SBG Studio</h1>
        <p className="studio-admin-name">{admin.name}</p>
      </div>
      <div className="stage-actions">
        {children}
        <button type="button" className="studio-btn studio-btn-secondary" onClick={onLogout} data-testid="logout">
          Log out
        </button>
      </div>
    </header>
  )
}
