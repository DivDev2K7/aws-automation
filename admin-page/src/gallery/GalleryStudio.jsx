import React, { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import StageHeader from '../StageHeader'
import { Button, ConfirmButton, plural } from '../quiz/parts'
import TileEditor, { Picture } from './TileEditor'
import { blankPiece, pieceFiles, pieceFrom, pieceOnWall } from './paint'

const TABS = [['wall', 'Photo wall'], ['add', 'Add photos']]
const KINDS = { replaced: 'Replaced', added: 'Added' }
const photoUrl = (id) => `/api/gallery/${id}`
let count = 0

export default function GalleryStudio({ admin, start, onBack, onLogout }) {
  const [tab, setTab] = useState(start)
  const [wall, setWall] = useState(null) // { tiles: [{ id, kind }], room }
  const [wallProblem, setWallProblem] = useState('')
  const [round, setRound] = useState(0)
  const [open, setOpen] = useState(null) // number of the opened tile, from 0
  const [ready, setReady] = useState([]) // made but not on the wall yet: [{ key, name, piece }]
  const [editing, setEditing] = useState(null) // in the tile editor: { piece, name, key? }
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [message, setMessage] = useState('')
  const timer = useRef(0)
  const input = useRef(null)
  const headingRef = useRef(null)
  const last = useRef(null)

  useEffect(() => {
    let active = true
    api('GET', '/gallery').then(
      (found) => active && (setWall(found), setWallProblem('')),
      (error) => active && setWallProblem(error.message)
    )
    return () => {
      active = false
    }
  }, [round])
  useEffect(() => {
    // Coming back from a tile returns to it in the wall, not to the top of the page.
    const tile = open === null && tab === 'wall' && document.querySelector('[data-last]')
    if (tile) {
      tile.focus({ preventScroll: true })
      tile.scrollIntoView({ block: 'center' })
      return
    }
    window.scrollTo(0, 0)
    headingRef.current?.focus({ preventScroll: true })
  }, [tab, open, Boolean(editing)])
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (!ready.length) return
    const ask = (e) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [ready.length > 0])

  function notify(text) {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = setTimeout(() => setMessage(''), 4000)
  }
  function show(number) {
    setProblem('')
    if (number !== null) last.current = number
    setOpen(number)
  }
  function edit(what) {
    setProblem('')
    setEditing(what)
  }
  async function attempt(work) {
    setBusy(true)
    setProblem('')
    try {
      await work()
    } catch (error) {
      setProblem(error.message)
    } finally {
      setBusy(false)
    }
  }

  const choose = (e) => {
    const files = [...e.target.files]
    e.target.value = ''
    if (!files.length) return
    attempt(async () => {
      const found = []
      const problems = []
      const space = open !== null ? 1 : Math.max(0, wall.room - ready.length)
      if (files.length > space) problems.push(`The wall has room for ${plural(wall.room, 'more photo')}.`)
      const unread = []
      for (const file of files.slice(0, space)) {
        try {
          found.push({ key: ++count, name: file.name, piece: await pieceFrom(file) })
        } catch {
          unread.push(file.name)
        }
      }
      if (unread.length) problems.unshift(`Could not read ${unread.join(', ')}. Try a JPG or PNG.`)
      if (open === null) setReady((all) => [...all, ...found])
      else if (found.length) setEditing({ piece: found[0].piece, name: found[0].name })
      if (problems.length) throw new Error(problems.join(' '))
    })
  }
  const reload = async () => setWall(await api('GET', '/gallery'))
  const replace = (piece) =>
    attempt(async () => {
      const { id } = await api('PUT', `/gallery/${tile.id}`, await pieceFiles(piece))
      setWall((w) => ({ ...w, tiles: w.tiles.map((t, i) => (i === open ? { id, kind: t.kind === 'added' ? 'added' : 'replaced' } : t)) }))
      setEditing(null)
      notify('Replaced on the website.')
    })
  const remove = () =>
    attempt(async () => {
      await api('DELETE', `/gallery/${tile.id}`)
      const added = tile.kind === 'added'
      if (added) show(null)
      notify(added ? 'Taken off the wall.' : 'Back to the original.')
      await reload()
    })
  const keep = (piece) => {
    setReady((all) => (editing.key ? all.map((r) => (r.key === editing.key ? { ...r, piece } : r)) : [...all, { key: ++count, name: editing.name, piece }]))
    edit(null)
  }
  // One at a time, so a lost connection keeps the photos that were not sent.
  const add = () =>
    attempt(async () => {
      let done = 0
      let failed = ''
      for (const one of ready) {
        try {
          await api('POST', '/gallery', await pieceFiles(one.piece))
          done++
          setReady((all) => all.filter((r) => r !== one))
        } catch (error) {
          failed = error.message
          break
        }
      }
      if (done) {
        notify(`${plural(done, 'photo')} added to the wall.`)
        await reload().catch(() => setRound((r) => r + 1))
      }
      if (failed) throw new Error(done ? `${failed} ${plural(ready.length - done, 'photo')} not added yet.` : failed)
      setTab('wall')
    })

  const site = import.meta.env.VITE_MAIN_SITE_URL?.trim().replace(/\/$/, '')
  const tile = open !== null ? wall?.tiles[open] : null
  const picker = (label, multiple) => (
    <>
      <Button disabled={busy} onClick={() => input.current.click()}>{label}</Button>
      <input ref={input} type="file" accept="image/*" multiple={multiple} hidden onChange={choose} data-testid="wall-file" />
    </>
  )
  return (
    <main className="studio-stage" data-testid="gallery-studio">
      <StageHeader admin={admin} onLogout={onLogout} busy={busy} guard={editing ? 'Lose this tile?' : ready.length ? 'Lose photos?' : ''}>
        <ConfirmButton skip={!ready.length && !editing} confirm={editing ? 'Lose this tile?' : 'Lose chosen photos?'} onConfirm={onBack} disabled={busy} data-testid="to-cards">All cards</ConfirmButton>
      </StageHeader>
      <section className="quiz-panel">
        <nav className="quiz-tabs" aria-label="Gallery">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} disabled={busy || Boolean(editing)} onClick={() => { show(null); setTab(id) }}>
              {label}
            </button>
          ))}
        </nav>
        <h2 ref={headingRef} tabIndex={-1}>{tile ? `${editing ? 'Edit tile' : 'Tile'} ${open + 1}` : editing ? 'Edit new tile' : tab === 'add' ? 'Add photos' : 'Photo wall'}</h2>
        {wallProblem ? (
          <div className="quiz-problem" role="alert">
            <p>{wallProblem}</p>
            <Button onClick={() => { setWallProblem(''); setRound(round + 1) }}>Try again</Button>
          </div>
        ) : !wall ? (
          <p className="quiz-summary" role="status">Loading the wall…</p>
        ) : editing ? (
          <TileEditor
            start={editing.piece} busy={busy} setProblem={setProblem} onCancel={() => edit(null)}
            {...(tile ? { saveLabel: 'Replace on website', confirm: 'Confirm replace', onSave: replace } : { saveLabel: 'Done', onSave: keep })}
          />
        ) : tile ? (
          <>
            <div className="wall-chosen"><img src={photoUrl(tile.id) + '-full'} alt={`Photo on tile ${open + 1}`} data-testid="wall-current" /></div>
            <div className="quiz-actions">
              <Button look="primary" disabled={busy} onClick={() => attempt(async () => setEditing({ piece: await pieceOnWall(tile.id, tile.kind) }))}>Edit this tile</Button>
              {picker('Choose new picture')}
              <Button disabled={busy} onClick={() => edit({ piece: blankPiece() })}>Start blank</Button>
              {tile.kind !== 'original' && (
                <ConfirmButton disabled={busy} confirm="Confirm" onConfirm={remove}>{tile.kind === 'added' ? 'Take off the wall' : 'Go back to original'}</ConfirmButton>
              )}
              <Button disabled={busy} onClick={() => show(null)}>All tiles</Button>
            </div>
          </>
        ) : tab === 'add' ? (
          <>
            <p className="quiz-summary">{wall.room ? `Each photo gets its own tile. Room for ${wall.room} more.` : 'The wall is full. Replace a photo, or take one off.'}</p>
            {ready.length > 0 && (
              <ul className="wall-grid is-adding">
                {ready.map(({ key, name, piece }) => (
                  <li key={key} data-testid="wall-chosen">
                    <Picture piece={piece} label={`Preview of ${name}`} />
                    <div className="quiz-actions">
                      <Button disabled={busy} aria-label={`Edit ${name}`} onClick={() => edit({ key, name, piece })}>Edit</Button>
                      <Button disabled={busy} aria-label={`Remove ${name}`} onClick={() => setReady(ready.filter((r) => r.key !== key))}>Remove</Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="quiz-actions">
              {ready.length > 0 && <ConfirmButton look="primary" disabled={busy} confirm="Confirm add" onConfirm={add}>{busy ? 'Working…' : `Add ${plural(ready.length, 'photo')} to website`}</ConfirmButton>}
              {wall.room > ready.length && picker(ready.length ? 'Choose more' : 'Choose photos', true)}
              {wall.room > ready.length && <Button disabled={busy} onClick={() => edit({ piece: blankPiece(), name: 'blank tile' })}>Start blank</Button>}
            </div>
          </>
        ) : (
          <>
            <div className="quiz-question-top">
              <p className="quiz-summary" data-testid="wall-count">{plural(wall.tiles.length, 'photo')}. Pick one to edit or replace it.</p>
              {site && <a className="studio-btn studio-btn-secondary" href={`${site}/gallery.html`} target="_blank" rel="noreferrer">View on website</a>}
            </div>
            <ul className="wall-grid">
              {wall.tiles.map(({ id, kind }, i) => (
                <li key={i}>
                  <button type="button" className="wall-tile" data-testid="wall-tile" data-last={last.current === i ? '' : undefined} aria-label={`Tile ${i + 1}${KINDS[kind] ? ', ' + KINDS[kind].toLowerCase() : ''}`} onClick={() => show(i)}>
                    <img src={photoUrl(id)} alt="" width="384" height="240" loading="lazy" decoding="async" />
                    <span>{i + 1}{KINDS[kind] && <em>{KINDS[kind]}</em>}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {problem && <p className="quiz-problem" role="alert">{problem}</p>}
      </section>
      <p className={'quiz-message' + (message ? ' is-shown' : '')} role="status" data-testid="wall-message">{message}</p>
    </main>
  )
}
