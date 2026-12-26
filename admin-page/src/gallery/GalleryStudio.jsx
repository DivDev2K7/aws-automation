import React, { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { openPicture, tileFiles } from '../blog/picture'
import StageHeader from '../StageHeader'
import { Button, ConfirmButton, plural } from '../quiz/parts'

const TABS = [['wall', 'Photo wall'], ['add', 'Add photos']]
const KINDS = { replaced: 'Replaced', added: 'Added' }
const photoUrl = (id) => `/api/gallery/${id}`
let count = 0

// A chosen photo, shown exactly as its tile will crop it.
function Chosen({ photo, disabled, onMove, children }) {
  const { url, width, height, at, name } = photo
  const uneven = Math.abs(width / height - 1.6) > 0.02
  return (
    <div className="wall-chosen" data-testid="wall-chosen">
      <img src={url} alt={`Preview of ${name}`} style={{ objectPosition: `${at * 100}% ${at * 100}%` }} />
      {uneven && (
        <label className="wall-slide">
          Move the picture {width / height > 1.6 ? 'left or right' : 'up or down'}
          <input type="range" min="0" max="1" step="0.01" value={at} disabled={disabled} onChange={(e) => onMove(Number(e.target.value))} />
        </label>
      )}
      {photo.error && <p className="quiz-help is-error">{photo.error}</p>}
      {children}
    </div>
  )
}

export default function GalleryStudio({ admin, start, onBack, onLogout }) {
  const [tab, setTab] = useState(start)
  const [wall, setWall] = useState(null) // { tiles: [{ id, kind }], room }
  const [wallProblem, setWallProblem] = useState('')
  const [round, setRound] = useState(0)
  const [open, setOpen] = useState(null) // number of the opened tile, from 0
  const [chosen, setChosen] = useState([]) // photos picked but not on the wall yet
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [message, setMessage] = useState('')
  const timer = useRef(0)
  const input = useRef(null)
  const headingRef = useRef(null)
  const held = useRef([])
  held.current = chosen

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
    const last = open === null && tab === 'wall' && document.querySelector('[data-last]')
    if (last) {
      last.focus({ preventScroll: true })
      last.scrollIntoView({ block: 'center' })
      return
    }
    window.scrollTo(0, 0)
    headingRef.current?.focus({ preventScroll: true })
  }, [tab, open])
  const drop = (photos) => photos.forEach((p) => { URL.revokeObjectURL(p.url); p.image.close() })
  useEffect(() => () => { clearTimeout(timer.current); drop(held.current) }, [])
  useEffect(() => {
    if (!chosen.length) return
    const ask = (e) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [chosen.length > 0])

  const last = useRef(null)
  function notify(text) {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = setTimeout(() => setMessage(''), 4000)
  }
  function clear() {
    drop(chosen)
    setChosen([])
    setProblem('')
  }
  function show(number) {
    clear()
    if (number !== null) last.current = number
    setOpen(number)
  }

  async function choose(e) {
    const files = [...e.target.files]
    e.target.value = ''
    if (!files.length) return
    setProblem('')
    setBusy(true)
    const found = []
    const unread = []
    for (const file of files) {
      try {
        const image = await openPicture(file)
        found.push({ key: ++count, name: file.name, image, url: URL.createObjectURL(file), width: image.width, height: image.height, at: 0.5 })
      } catch {
        unread.push(file.name)
      }
    }
    const problems = unread.length ? [`Could not read ${unread.join(', ')}. Try a JPG or PNG.`] : []
    if (open !== null) {
      if (found.length) {
        drop(chosen)
        setChosen(found)
      }
    } else {
      const space = Math.max(0, wall.room - chosen.length)
      if (found.length > space) problems.push(`The wall has room for ${plural(wall.room, 'more photo')}.`)
      drop(found.slice(space))
      setChosen([...chosen, ...found.slice(0, space)])
    }
    setProblem(problems.join(' '))
    setBusy(false)
  }
  const move = (key) => (at) => setChosen((all) => all.map((p) => (p.key === key ? { ...p, at } : p)))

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
  const reload = async () => setWall(await api('GET', '/gallery'))
  const replace = () =>
    attempt(async () => {
      const { id } = await api('PUT', `/gallery/${tile.id}`, await tileFiles(chosen[0].image, chosen[0].at))
      setWall((w) => ({ ...w, tiles: w.tiles.map((t, i) => (i === open ? { id, kind: t.kind === 'added' ? 'added' : 'replaced' } : t)) }))
      clear()
      notify('Replaced on the website.')
    })
  const remove = () =>
    attempt(async () => {
      await api('DELETE', `/gallery/${tile.id}`)
      const added = tile.kind === 'added'
      if (added) show(null)
      else clear()
      notify(added ? 'Taken off the wall.' : 'Back to the original.')
      await reload()
    })
  // One at a time, so a lost connection keeps the photos that were not sent.
  const add = () =>
    attempt(async () => {
      let done = 0
      let failed = ''
      for (const photo of chosen) {
        try {
          await api('POST', '/gallery', await tileFiles(photo.image, photo.at))
          done++
          drop([photo])
          setChosen((all) => all.filter((p) => p !== photo))
        } catch (error) {
          failed = error.message
          break
        }
      }
      if (done) {
        notify(`${plural(done, 'photo')} added to the wall.`)
        await reload().catch(() => setRound((r) => r + 1))
      }
      if (failed) throw new Error(done ? `${failed} ${plural(chosen.length - done, 'photo')} not added yet.` : failed)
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
      <StageHeader admin={admin} onLogout={onLogout}>
        <ConfirmButton skip={!chosen.length} confirm="Lose chosen photos?" onConfirm={onBack} disabled={busy} data-testid="to-cards">Cards</ConfirmButton>
      </StageHeader>
      <section className="quiz-panel">
        <nav className="quiz-tabs" aria-label="Gallery">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} disabled={busy} onClick={() => { if (tab !== id || open !== null) show(null); setTab(id) }}>
              {label}
            </button>
          ))}
        </nav>
        <h2 ref={headingRef} tabIndex={-1}>{tile ? `Tile ${open + 1}` : tab === 'add' ? 'Add photos' : 'Photo wall'}</h2>
        {wallProblem ? (
          <div className="quiz-problem" role="alert">
            <p>{wallProblem}</p>
            <Button onClick={() => { setWallProblem(''); setRound(round + 1) }}>Try again</Button>
          </div>
        ) : !wall ? (
          <p className="quiz-summary" role="status">Loading the wall…</p>
        ) : tile ? (
          <>
            {chosen[0] ? (
              <Chosen photo={chosen[0]} disabled={busy} onMove={move(chosen[0].key)} />
            ) : (
              <div className="wall-chosen"><img src={photoUrl(tile.id)} alt={`Photo on tile ${open + 1}`} data-testid="wall-current" /></div>
            )}
            <div className="quiz-actions">
              {chosen[0] && <ConfirmButton look="primary" disabled={busy} confirm="Confirm replace" onConfirm={replace}>{busy ? 'Replacing…' : 'Replace on website'}</ConfirmButton>}
              {picker(chosen[0] ? 'Choose another' : 'Choose new picture')}
              {chosen[0] && <Button disabled={busy} onClick={clear}>Keep current</Button>}
              {!chosen[0] && tile.kind !== 'original' && (
                <ConfirmButton disabled={busy} confirm="Confirm" onConfirm={remove}>{tile.kind === 'added' ? 'Take off the wall' : 'Go back to original'}</ConfirmButton>
              )}
              <Button disabled={busy} onClick={() => show(null)}>All tiles</Button>
            </div>
          </>
        ) : tab === 'add' ? (
          <>
            <p className="quiz-summary">{wall.room ? `Each photo gets its own tile. Room for ${wall.room} more.` : 'The wall is full. Replace a photo, or take one off.'}</p>
            <ul className="wall-grid is-adding">
              {chosen.map((p) => (
                <li key={p.key}>
                  <Chosen photo={p} disabled={busy} onMove={move(p.key)}>
                    <Button disabled={busy} aria-label={`Remove ${p.name}`} onClick={() => { drop([p]); setChosen(chosen.filter((x) => x !== p)) }}>Remove</Button>
                  </Chosen>
                </li>
              ))}
            </ul>
            <div className="quiz-actions">
              {chosen.length > 0 && <ConfirmButton look="primary" disabled={busy} confirm="Confirm add" onConfirm={add}>{busy ? 'Adding…' : `Add ${plural(chosen.length, 'photo')} to website`}</ConfirmButton>}
              {wall.room > chosen.length && picker(chosen.length ? 'Choose more' : 'Choose photos', true)}
            </div>
          </>
        ) : (
          <>
            <div className="quiz-question-top">
              <p className="quiz-summary" data-testid="wall-count">{plural(wall.tiles.length, 'photo')}. Pick one to replace it.</p>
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
