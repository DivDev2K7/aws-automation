import React, { useEffect, useRef, useState } from 'react'
import { api } from './api'
import { Button, Field, Toast, plural } from './quiz/parts'
import { useMediaQuery } from './StudioShell'

const ROLES = { admin: 'Admin', editorial: 'Editorial', member: 'Member' }
const SHOWN = 50
const day = (time) => (time ? new Date(time).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '')
const initialsOf = (name, email) => {
  const src = (name || email || '').trim()
  const parts = src.split(/\s+/)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return src.slice(0, 2).toUpperCase() || 'M'
}

export default function Members({ onBack }) {
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const [members, setMembers] = useState(null)
  const [problem, setProblem] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(null)
  const [round, setRound] = useState(0)
  const [search, setSearch] = useState('')
  const [domain, setDomain] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('active')
  const [limit, setLimit] = useState(SHOWN)
  const headingRef = useRef(null)
  const timer = useRef(0)

  useEffect(() => {
    window.scrollTo(0, 0)
    headingRef.current?.focus({ preventScroll: true })
    return () => clearTimeout(timer.current)
  }, [])

  useEffect(() => {
    let active = true
    api('GET', '/members').then(
      (rows) => active && setMembers(rows),
      (error) => active && setProblem(error.message)
    )
    return () => {
      active = false
    }
  }, [round])

  function refresh() {
    setMembers(null)
    setProblem('')
    setRound(round + 1)
  }

  async function changeRole(member, next) {
    setSaving(member.id)
    setProblem('')
    try {
      await api('PUT', `/members/${member.id}`, { role: next })
      setMembers((all) => all.map((m) => (m.id === member.id ? { ...m, role: next } : m)))
      clearTimeout(timer.current)
      setMessage(`${member.name} is now ${next === 'editorial' ? 'Editorial' : 'a Member'}.`)
      timer.current = setTimeout(() => setMessage(''), 4000)
    } catch (error) {
      setProblem(error.message)
    } finally {
      setSaving(null)
    }
  }

  const domains = [...new Set((members ?? []).map((m) => m.domain).filter(Boolean))].sort()
  const words = search.trim().toLowerCase()
  const found = (members ?? []).filter(
    (m) =>
      (!domain || m.domain === domain) &&
      (!role || m.role === role) &&
      (!status || m.active === (status === 'active')) &&
      (!words || [m.name, m.email, m.regNo, m.domain].some((t) => t.toLowerCase().includes(words)))
  )

  return (
    <div className="studio-page studio-page--narrow" data-testid="members">
      <div className="studio-page-head">
        <h2 ref={headingRef} tabIndex={-1}>Manage members</h2>
        {!isDesktop && <Button look="quiet" onClick={onBack} data-testid="to-home">Dashboard</Button>}
      </div>
      <p className="studio-lead">
        Admins can do everything here. Editorial can only use the blog. Members cannot log in. Names, admins and
        removals come from the club site and are changed there.
      </p>
      {problem && (
        <div className="quiz-problem" role="alert">
          <p>{problem}</p>
        </div>
      )}

      <div className="studio-list-shell">
        <div className="studio-list-toolbar">
          <Field
            id="member-search"
            label="Search by name, Gmail, reg no or domain"
            type="search"
            wrapperClassName="quiz-field--search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Field id="member-domain" label="Domain" as="select" value={domains.includes(domain) ? domain : ''} onChange={(e) => setDomain(e.target.value)}>
            <option value="">All domains</option>
            {domains.map((d) => <option key={d}>{d}</option>)}
          </Field>
          <Field id="member-role" label="Role" as="select" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">All roles</option>
            {Object.entries(ROLES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </Field>
          <Field id="member-status" label="Status" as="select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Field>
          <Button onClick={refresh} disabled={!members && !problem}>Refresh</Button>
          <p className="studio-list-count" role="status" data-testid="member-count">
            {members ? plural(found.length, 'person').replace('persons', 'people') : problem ? '' : 'Loading members…'}
          </p>
        </div>

        {members && found.length === 0 ? (
          <div className="studio-list-empty">
            <h3>No members match</h3>
            <p>Try clearing a filter or searching with another name, email or registration number.</p>
            {(search || domain || role || status !== 'active') && (
              <Button onClick={() => { setSearch(''); setDomain(''); setRole(''); setStatus('active') }}>Reset filters</Button>
            )}
          </div>
        ) : (
          <ul className="studio-list-rows">
            {found.slice(0, limit).map((m) => (
              <li key={m.id} className="studio-list-row" data-testid="member">
                <div className="member-identity">
                  <span className="member-avatar" aria-hidden="true">{initialsOf(m.name, m.email)}</span>
                  <div className="studio-list-main">
                    <h3>{m.name || m.email}</h3>
                    <p className="quiz-meta">
                      {[m.email, m.regNo, m.domain, m.joined && `Added ${day(m.joined)}`, !m.active && 'Inactive'].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>
                {m.role === 'admin' || (!m.active && m.role === 'member') ? (
                  <p className={`member-role member-role--${m.role}`}>{ROLES[m.role]}</p>
                ) : (
                  <select
                    className="studio-input member-select"
                    aria-label={`Role of ${m.name || m.email}`}
                    value={m.role}
                    disabled={saving !== null}
                    onChange={(e) => changeRole(m, e.target.value)}
                  >
                    <option value="member">Member</option>
                    <option value="editorial">Editorial</option>
                  </select>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {found.length > limit && (
        <Button className="quiz-more" onClick={() => setLimit(limit + SHOWN)}>Show more ({found.length - limit} left)</Button>
      )}
      <Toast message={message} testId="member-message" />
    </div>
  )
}
