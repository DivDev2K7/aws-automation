import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CloseIcon, DashboardIcon, LogoutIcon, MembersIcon, MenuIcon, PanelHideIcon, PanelShowIcon, StudioMarkSvg } from './icons'
import { ThemeToggle } from './theme'

export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    setMatches(mq.matches)
    const onChange = (e) => setMatches(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [query])
  return matches
}

const RAIL_KEY = 'studio-rail-hidden'
const readHidden = () => {
  try {
    return localStorage.getItem(RAIL_KEY) === '1'
  } catch {
    return false
  }
}
const saveHidden = (hidden) => {
  try {
    localStorage.setItem(RAIL_KEY, hidden ? '1' : '0')
  } catch {}
}

const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'ST'

export default function StudioShell({ admin, view, days, onDaysChange, navDisabled, onNavigate, onLogout, leavePrompt, children }) {
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const isWide = useMediaQuery('(min-width: 1180px)')
  const [menuOpen, setMenuOpen] = useState(false)
  const [railHidden, setRailHidden] = useState(readHidden)
  const [indicator, setIndicator] = useState({ top: 0, height: 0, ready: false })
  const menuBtnRef = useRef(null)
  const panelRef = useRef(null)
  const hideBtnRef = useRef(null)
  const showBtnRef = useRef(null)
  const navRefs = useRef({})
  const pendingFocusRef = useRef(null)

  const items = [
    { id: 'home', label: 'Dashboard', icon: <DashboardIcon />, color: '#ff9900' },
    ...(admin.role === 'admin' ? [{ id: 'members', label: 'Members', icon: <MembersIcon />, color: '#cba6ff' }] : []),
  ]

  useLayoutEffect(() => {
    if (!isDesktop || railHidden) {
      setIndicator((s) => (s.ready ? { ...s, ready: false } : s))
      return
    }
    const activeEl = navRefs.current[view]
    if (activeEl) {
      setIndicator({ top: activeEl.offsetTop, height: activeEl.offsetHeight, ready: true })
    } else {
      setIndicator((s) => (s.ready ? { ...s, ready: false } : s))
    }
  }, [isDesktop, railHidden, view, admin.role])

  useEffect(() => {
    if (isDesktop) setMenuOpen(false)
  }, [isDesktop])

  useEffect(() => {
    if (pendingFocusRef.current === 'show' && railHidden) {
      pendingFocusRef.current = null
      showBtnRef.current?.focus()
    } else if (pendingFocusRef.current === 'hide' && !railHidden) {
      pendingFocusRef.current = null
      hideBtnRef.current?.focus()
    }
  }, [railHidden])

  useEffect(() => {
    if (!menuOpen) return undefined
    const onPointerDown = (e) => {
      if (!panelRef.current?.contains(e.target) && !menuBtnRef.current?.contains(e.target)) {
        setMenuOpen(false)
      }
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setMenuOpen(false)
        menuBtnRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  const choose = (id) => {
    if (navDisabled) return
    setMenuOpen(false)
    onNavigate(id)
  }

  const toggleRail = (nextHidden) => {
    pendingFocusRef.current = nextHidden ? 'show' : 'hide'
    setRailHidden(nextHidden)
    saveHidden(nextHidden)
  }

  const roleLabel = admin.role === 'admin' ? 'Admin' : 'Editorial'

  const renderNavItems = () =>
    items.map((item) => {
      const current = view === item.id
      return (
        <button
          key={item.id}
          ref={(el) => {
            navRefs.current[item.id] = el
          }}
          type="button"
          className={'rail-item' + (current ? ' is-current' : '')}
          style={{ '--item-accent': item.color }}
          aria-current={current ? 'page' : undefined}
          disabled={navDisabled}
          onClick={() => choose(item.id)}
          data-testid={`rail-${item.id}`}
        >
          <span className="rail-square" aria-hidden="true" />
          <span className="rail-item-label">{item.label}</span>
        </button>
      )
    })

  const renderAdminInfo = () => (
    <div className="rail-user" data-testid="admin-info">
      <div className="rail-user-meta">
        <strong title={admin.name}>{admin.name}</strong>
        {admin.email && <span className="rail-user-email" title={admin.email}>{admin.email}</span>}
        <span className="rail-user-role">{roleLabel}</span>
      </div>
    </div>
  )

  return (
    <div
      className={'studio-frame' + (isDesktop && railHidden ? ' is-rail-hidden' : '')}
      data-shell={view === 'home' ? 'home' : 'desk'}
      data-rail={isDesktop ? (railHidden ? 'hidden' : 'open') : 'mobile'}
    >
      {isDesktop ? (
        <>
          <aside
            id="studio-rail"
            className="studio-rail"
            aria-label="Studio sidebar"
            aria-hidden={railHidden}
            inert={railHidden ? '' : undefined}
          >
            <div className="rail-head">
              <div className="rail-brand">
                <span className="rail-mark"><StudioMarkSvg /></span>
                <div className="rail-brand-text">
                  <strong>AWS SBG Studio</strong>
                  <span>VIT Vellore</span>
                </div>
              </div>
              <button
                ref={hideBtnRef}
                type="button"
                className="rail-toggle-btn"
                aria-expanded={!railHidden}
                aria-controls="studio-rail"
                aria-label="Hide panel"
                title="Hide panel"
                onClick={() => toggleRail(true)}
                data-testid="hide-panel"
              >
                <PanelHideIcon />
              </button>
            </div>

            <nav className="rail-nav" aria-label="Studio">
              {renderNavItems()}
            </nav>

            <div className="rail-footer">
              {renderAdminInfo()}
              <button
                type="button"
                className="rail-logout-link"
                disabled={navDisabled}
                onClick={onLogout}
                data-testid="logout"
              >
                Log out
              </button>
            </div>
          </aside>
        </>
      ) : (
        <header className="studio-topbar">
          <div className="topbar-brand">
            <span className="rail-mark"><StudioMarkSvg /></span>
            <strong>AWS SBG Studio</strong>
          </div>
          <div className="topbar-controls">
            <ThemeToggle className="topbar-theme-btn" />
            <button
              ref={menuBtnRef}
              type="button"
              className="studio-btn studio-btn-secondary topbar-menu-btn"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav-panel"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              disabled={navDisabled}
              onClick={() => setMenuOpen((v) => !v)}
              data-testid="mobile-menu-btn"
            >
              {menuOpen ? <CloseIcon /> : <MenuIcon />}
              <span>Menu</span>
            </button>
          </div>

          {menuOpen && (
            <>
              <div className="mobile-nav-backdrop" aria-hidden="true" />
              <div
                id="mobile-nav-panel"
                ref={panelRef}
                className="mobile-nav-panel"
                role="dialog"
                aria-label="Studio navigation"
              >
                <nav className="rail-nav" aria-label="Studio">
                  {renderNavItems()}
                </nav>
                <div className="rail-footer">
                  {renderAdminInfo()}
                  <button
                    type="button"
                    className="studio-btn studio-btn-secondary rail-logout"
                    disabled={navDisabled}
                    onClick={() => {
                      setMenuOpen(false)
                      onLogout()
                    }}
                    data-testid="logout"
                  >
                    <LogoutIcon />
                    <span>Log out</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </header>
      )}

      <main className={'studio-workspace' + (view === 'home' ? ' is-home' : '')}>
        {isDesktop && (
          <div className="desktop-topbar">
            <div className="desktop-topbar-left">
              {railHidden && (
                <button
                  ref={showBtnRef}
                  type="button"
                  className="topbar-quiet-btn show-panel-btn"
                  aria-expanded="false"
                  aria-controls="studio-rail"
                  aria-label="Show panel"
                  onClick={() => toggleRail(false)}
                  data-testid="show-panel"
                >
                  <PanelShowIcon />
                  <span>Show panel</span>
                </button>
              )}
              {view === 'home' && admin.role === 'admin' && isWide && (
                <div className="topbar-periods" role="group" aria-label="Time period">
                  {[7, 30, 90].map((p) => (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={days === p}
                      onClick={() => onDaysChange(p)}
                      data-testid={`period-${p}`}
                    >
                      {p} days
                    </button>
                  ))}
                </div>
              )}
            </div>
            <ThemeToggle className="topbar-theme-btn" />
          </div>
        )}
        {leavePrompt && (
          <div className="leave-prompt" role="alertdialog" aria-label="Unsaved changes" data-testid="leave-prompt">
            <p>{leavePrompt.message}</p>
            <div className="leave-prompt-actions">
              <button type="button" className="studio-btn studio-btn-secondary" onClick={leavePrompt.onCancel} data-testid="leave-cancel">
                Keep editing
              </button>
              <button type="button" className="studio-btn studio-btn-danger" onClick={leavePrompt.onConfirm} data-testid="leave-confirm">
                Leave
              </button>
            </div>
          </div>
        )}
        <div key={view} className="studio-work-enter">
          {children}
        </div>
      </main>
    </div>
  )
}
