import React, { createContext, useContext } from 'react'
import Brand from './Brand'
import { cardsFor } from './cards'
import { ConfirmButton } from './quiz/parts'

// Set around the screens behind the cards: { current, go(cardId or 'home') }. Without it there is no quick menu.
export const Menu = createContext(null)

// `guard` is what to ask before leaving a screen that would lose something.
export default function StageHeader({ admin, onLogout, busy, guard, children }) {
  const menu = useContext(Menu)
  return (
    <header className={'stage-header' + (menu ? ' has-menu' : '')}>
      <div className="stage-brand">
        <Brand />
        <div>
          <h1>AWS SBG Studio</h1>
          <p className="studio-admin-name">{admin.name}</p>
        </div>
      </div>
      {menu && (
        <nav className="stage-menu" aria-label="Studio">
          {[{ id: 'home', short: 'Dashboard' }, ...cardsFor(admin)].map(({ id, short }) => (
            <ConfirmButton
              key={id}
              look="menu"
              skip={!guard}
              confirm={guard}
              disabled={busy}
              aria-current={menu.current === id ? 'page' : undefined}
              onConfirm={() => menu.current !== id && menu.go(id)}
              data-testid={`menu-${id}`}
            >
              {short}
            </ConfirmButton>
          ))}
        </nav>
      )}
      <div className="stage-actions">
        {children}
        <button type="button" className="studio-btn studio-btn-secondary" onClick={onLogout} data-testid="logout">
          Log out
        </button>
      </div>
    </header>
  )
}
