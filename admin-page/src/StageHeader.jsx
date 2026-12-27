import React from 'react'
import { StudioMarkSvg } from './icons'
import { ThemeToggle } from './theme'

export default function StageHeader({ admin, onLogout, children }) {
  return (
    <header className="stage-header">
      <div className="stage-brand">
        <span className="rail-mark"><StudioMarkSvg /></span>
        <div>
          <h1>AWS SBG Studio</h1>
          <p className="studio-admin-name">{admin.name}</p>
        </div>
      </div>
      <div className="stage-actions">
        <ThemeToggle />
        {children}
        <button type="button" className="studio-btn studio-btn-secondary" onClick={onLogout} data-testid="logout">
          Log out
        </button>
      </div>
    </header>
  )
}
