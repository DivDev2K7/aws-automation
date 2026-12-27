import React, { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { CardsIcon, UploadIcon } from '../icons'
import { Button, ConfirmButton, Toast, plural } from '../quiz/parts'
import TileEditor, { Picture } from './TileEditor'
import { blankPiece, pieceFiles, pieceFrom, pieceOnWall } from './paint'

const TABS = [['wall', 'Photo wall'], ['add', 'Add photos']]
const KINDS = { replaced: 'Replaced', added: 'Added' }
const photoUrl = (id) => `/api/gallery/${id}`
let count = 0

export default function GalleryStudio({ start, ready, setReady, onBack, onBusyChange, onLeaveGuard }) {
  const [tab, setTab] = useState(start)
  const [wall, setWall] = useState(null) // { tiles: [{ id, kind }], room }
  const [wallProblem, setWallProblem] = useState('')
  const [round, setRound] = useState(0)
  const [open, setOpen] = useState(null) // number of the opened tile, from 0
  const [editing, setEditing] = useState(null) // in the tile editor: { piece, name, key? }
  const [tabPrompt, setTabPrompt] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [message, setMessage] = useState('')
  const timer = useRef(0)
  const input = useRef(null)
  const headingRef = useRef(null)
  const last = useRef(null)

  useEffect(() => {
    onBusyChange?.(busy)
  }, [busy, onBusyChange])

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
    onLeaveGuard?.(editing ? 'Lose this tile?' : ready.length ? 'Lose chosen photos?' : '')
    return () => onLeaveGuard?.('')
  }, [Boolean(editing), ready.length, onLeaveGuard])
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

  // Shared check & decode pipeline for both the file button and drag-and-drop.
  function processFiles(fileList) {
    const files = [...(fileList ?? [])]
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

  const choose = (e) => {
    const files = [...e.target.files]
    e.target.value = ''
    processFiles(files)
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    if (!busy && wall.room > ready.length) processFiles(e.dataTransfer?.files)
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
  const picker = (label, multiple, look = 'secondary') => (
    <>
      <Button look={look} disabled={busy} onClick={() => input.current.click()}>{label}</Button>
      <input ref={input} type="file" accept="image/*" multiple={multiple} hidden onChange={choose} data-testid="wall-file" />
    </>
  )
  function chooseTab(id) {
    if (id === tab && !editing && open === null) return
    if (editing) {
      setTabPrompt(id)
      return
    }
    setTabPrompt(null)
    show(null)
    setTab(id)
  }

  return (
    <div className="studio-page" data-testid="gallery-studio">
      <nav className="studio-tabs" aria-label="Gallery">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} disabled={busy} onClick={() => chooseTab(id)}>
            {label}
          </button>
        ))}
      </nav>
      {tabPrompt && (
        <div className="leave-prompt" role="alertdialog" aria-label="Unsaved tile" data-testid="tab-leave-prompt">
          <p>Lose this tile?</p>
          <div className="leave-prompt-actions">
            <Button onClick={() => setTabPrompt(null)} data-testid="tab-leave-cancel">Keep editing</Button>
            <Button look="danger" onClick={() => { setTabPrompt(null); setEditing(null); show(null); setTab(tabPrompt) }} data-testid="tab-leave-confirm">Leave</Button>
          </div>
        </div>
      )}
      <div className="studio-page-head">
        <h2 ref={headingRef} tabIndex={-1}>{tile ? `${editing ? 'Edit tile' : 'Tile'} ${open + 1}` : editing ? 'Edit new tile' : tab === 'add' ? 'Add photos' : 'Photo wall'}</h2>
        <ConfirmButton look="quiet" skip={!ready.length && !editing} confirm={editing ? 'Lose this tile?' : 'Lose chosen photos?'} onConfirm={onBack} disabled={busy} data-testid="to-cards">
          <CardsIcon />
          <span>All cards</span>
        </ConfirmButton>
      </div>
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
              <ConfirmButton look="quiet-danger" disabled={busy} confirm="Confirm" onConfirm={remove}>{tile.kind === 'added' ? 'Take off the wall' : 'Go back to original'}</ConfirmButton>
            )}
            <Button look="quiet" disabled={busy} onClick={() => show(null)}>All tiles</Button>
          </div>
        </>
      ) : tab === 'add' ? (
        <>
          {wall.room > ready.length ? (
            <div
              className={'wall-dropzone' + (dragging ? ' is-drag' : '')}
              onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false) }}
              onDrop={onDrop}
            >
              <span className="wall-dropzone-icon" aria-hidden="true"><UploadIcon /></span>
              <h3>Drop photos here</h3>
              <p>Each photo gets its own tile. Room for {wall.room - ready.length} more.</p>
              <div className="quiz-actions">
                {picker(ready.length ? 'Choose more' : 'Choose photos', true, ready.length ? 'secondary' : 'primary')}
                <Button disabled={busy} onClick={() => edit({ piece: blankPiece(), name: 'blank tile' })}>Start blank</Button>
              </div>
            </div>
          ) : (
            <div className="studio-list-empty">
              <h3>Wall capacity reached</h3>
              <p>The wall is full. Replace a photo, or take one off.</p>
              <Button onClick={() => setTab('wall')}>Open photo wall</Button>
            </div>
          )}

          {ready.length > 0 && (
            <>
              <ul className="wall-grid is-adding">
                {ready.map(({ key, name, piece }) => (
                  <li key={key} className="wall-chosen-item" data-testid="wall-chosen">
                    <Picture piece={piece} label={`Preview of ${name}`} />
                    <div className="quiz-actions">
                      <Button className="studio-btn-compact" disabled={busy} aria-label={`Edit ${name}`} onClick={() => edit({ key, name, piece })}>Edit</Button>
                      <Button look="quiet-danger" className="studio-btn-compact" disabled={busy} aria-label={`Remove ${name}`} onClick={() => setReady(ready.filter((r) => r.key !== key))}>Remove</Button>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="studio-action-bar">
                <span className="studio-action-state">{plural(ready.length, 'photo')} ready to add</span>
                <div className="quiz-actions">
                  <ConfirmButton look="primary" disabled={busy} confirm="Confirm add" onConfirm={add}>
                    {busy ? 'Working…' : `Add ${plural(ready.length, 'photo')} to website`}
                  </ConfirmButton>
                </div>
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <div className="studio-page-head" style={{ marginBottom: 16 }}>
            <p className="quiz-summary" style={{ margin: 0 }} data-testid="wall-count">{plural(wall.tiles.length, 'photo')}. Pick one to edit or replace it.</p>
            {site && <a className="studio-btn studio-btn-secondary" href={`${site}/gallery.html`} target="_blank" rel="noreferrer">View on website</a>}
          </div>
          <ul className="wall-grid">
            {wall.tiles.map(({ id, kind }, i) => (
              <li key={i}>
                <button type="button" className="wall-tile" data-testid="wall-tile" data-last={last.current === i ? '' : undefined} aria-label={`Tile ${i + 1}${KINDS[kind] ? ', ' + KINDS[kind].toLowerCase() : ''}`} onClick={() => show(i)}>
                  <img src={photoUrl(id)} alt="" width="384" height="240" loading="lazy" decoding="async" />
                  <span className="wall-tile-num" aria-hidden="true">{i + 1}</span>
                  {KINDS[kind] && <span className="wall-tile-kind" aria-hidden="true">{KINDS[kind]}</span>}
                  <span className="wall-tile-edit" aria-hidden="true">Edit</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {problem && <p className="quiz-problem" role="alert">{problem}</p>}
      <Toast message={message} testId="wall-message" />
    </div>
  )
}
