import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { shrinkPicture } from '../blog/picture'
import { Button, ConfirmButton, Field } from '../quiz/parts'
import { FONTS, H, LIMITS, W, fill, fit } from './design'
import { paint, photoBox, textBox } from './paint'

const COLOURS = [['White', '#ffffff'], ['Black', '#000000'], ['Orange', '#ff9900'], ['Purple', '#b497ff'], ['Blue', '#8bcbff'], ['Green', '#9de5c6'], ['Red', '#e5484d']]
const clamp = (n, low, high) => Math.min(high, Math.max(low, n))
let gesture = 0
let nextId = 1000 // above the numbers saved texts get

export function Picture({ piece, label }) {
  const canvas = useRef(null)
  useLayoutEffect(() => paint(canvas.current, piece), [piece])
  return <canvas ref={canvas} className="tile-picture" width={W} height={H} role="img" aria-label={label} />
}

export function Colour({ label, value, onChange, colours = COLOURS }) {
  return (
    <div className="tile-colours" role="group" aria-label={label}>
      <span>{label}</span>
      {colours.map(([name, hex]) => (
        <button key={hex} type="button" aria-label={name} aria-pressed={value === hex} style={{ background: hex }} onClick={() => onChange(hex)} />
      ))}
      <input type="color" aria-label={`${label}, any other`} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}
// Sizes grow by steps that feel even: the same slide doubles a small thing or a large one.
function Size({ label, value, range: [low, high], onChange, onDone }) {
  const id = useId()
  const span = Math.log(high / low)
  return (
    <div className="wall-slide">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="range" min="0" max="1" step="0.005" value={Math.log(clamp(value, low, high) / low) / span} onChange={(e) => onChange(low * Math.exp(span * e.target.value))} onPointerUp={onDone} />
    </div>
  )
}

export default function TileEditor({ start, busy, saveLabel, confirm, onSave, onCancel, setProblem }) {
  // Every step is kept for Undo. Changes with the same `key`, such as one drag, count as one step.
  const [state, setState] = useState({ past: [], now: start, next: [], key: null })
  const [tool, setTool] = useState('move')
  const [picked, setPicked] = useState('photo') // 'photo' or the id of a text
  const [brush, setBrush] = useState({ color: '#ff9900', width: 14 })
  const [loading, setLoading] = useState(false)
  const canvas = useRef(null)
  const words = useRef(null)
  const input = useRef(null)
  const drag = useRef(null)
  const { now } = state
  const { design, image } = now
  const text = design.texts.find((t) => t.id === picked)
  const photo = image && design.photo
  const box = tool !== 'move' ? null : text ? textBox(text) : photo ? photoBox(photo, image) : null
  const photoRange = image ? [fit(image).width * 0.15, fill(image).width * 5] : LIMITS.photo

  useLayoutEffect(() => paint(canvas.current, now), [now])
  useEffect(() => {
    const ask = (e) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [])

  const change = (make, key = null) =>
    setState((s) => {
      const made = make(s.now)
      if (key && s.key === key) return { ...s, now: made, next: [] }
      return { past: [...s.past.slice(-99), s.now], now: made, next: [], key }
    })
  const draw = (make, key) => change((v) => ({ ...v, design: { ...v.design, ...make(v.design) } }), key)
  const setText = (id, more, key) => draw((d) => ({ texts: d.texts.map((t) => (t.id === id ? { ...t, ...more(t) } : t)) }), key)
  const setPhoto = (more, key) => draw((d) => ({ photo: { ...d.photo, ...more(d.photo) } }), key)
  const settle = () => setState((s) => ({ ...s, key: null }))
  const undo = () => setState((s) => (s.past.length ? { past: s.past.slice(0, -1), now: s.past.at(-1), next: [s.now, ...s.next], key: null } : s))
  const redo = () => setState((s) => (s.next.length ? { past: [...s.past, s.now], now: s.next[0], next: s.next.slice(1), key: null } : s))

  // Texts stay reachable: their middle never leaves the tile. A photo always keeps an edge inside it.
  const place = (id, x, y, key) => {
    if (id !== 'photo') return setText(id, () => ({ x: clamp(x, 0, W), y: clamp(y, 0, H) }), key)
    setPhoto((p) => {
      const b = photoBox(p, image)
      return { x: clamp(x, 60 - b.width / 2, W - 60 + b.width / 2), y: clamp(y, 60 - b.height / 2, H - 60 + b.height / 2) }
    }, key)
  }
  const resize = (id, size, key) => (id === 'photo' ? setPhoto(() => ({ width: clamp(size, ...photoRange) }), key) : setText(id, () => ({ size: clamp(size, ...LIMITS.size) }), key))

  const at = (e) => {
    const r = canvas.current.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]
  }
  function press(e) {
    if (busy || e.button || drag.current) return
    const [x, y] = at(e)
    const key = `drag-${++gesture}`
    if (tool === 'brush') {
      const used = design.strokes.reduce((n, s) => n + s.points.length, 0)
      if (design.strokes.length >= LIMITS.strokes || used > LIMITS.points - 2000) return setProblem('This tile has as much drawing as it can hold.')
      drag.current = { key, brush: true, last: [x, y], left: 2000 }
      draw((d) => ({ strokes: [...d.strokes, { ...brush, points: [[Math.round(x), Math.round(y)]] }] }), key)
    } else {
      const hit = design.texts.findLast((t) => {
        const b = textBox(t)
        return x > b.x - 12 && x < b.x + b.width + 12 && y > b.y && y < b.y + b.height
      })
      setPicked(hit ? hit.id : 'photo')
      const from = hit ?? photo
      if (!from) return
      drag.current = { key, id: hit ? hit.id : 'photo', dx: from.x - x, dy: from.y - y }
    }
    canvas.current.setPointerCapture(e.pointerId)
  }
  function slide(e) {
    const d = drag.current
    if (!d) return
    if (d.size) {
      const [x, y] = at(e)
      return resize(d.id, (d.size * Math.hypot(x - d.x, y - d.y)) / d.far, d.key)
    }
    if (!d.brush) {
      const [x, y] = at(e)
      return place(d.id, x + d.dx, y + d.dy, d.key)
    }
    const fresh = []
    for (const part of e.nativeEvent.getCoalescedEvents?.() ?? [e]) {
      const p = at(part)
      if (Math.hypot(p[0] - d.last[0], p[1] - d.last[1]) < 4 || d.left-- <= 0) continue
      d.last = p
      fresh.push(p.map(Math.round))
    }
    if (fresh.length) draw(({ strokes }) => ({ strokes: strokes.with(-1, { ...strokes.at(-1), points: [...strokes.at(-1).points, ...fresh] }) }), d.key)
  }
  const release = () => { drag.current = null }
  function grab(e) {
    if (busy || e.button) return
    e.preventDefault()
    const [x, y] = at(e)
    const mid = text ?? photo
    drag.current = { key: `drag-${++gesture}`, id: text ? text.id : 'photo', size: text ? text.size : photo.width, x: mid.x, y: mid.y, far: Math.max(20, Math.hypot(x - mid.x, y - mid.y)) }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function addText() {
    const id = ++nextId
    draw((d) => ({ texts: [...d.texts, { id, text: 'Your text', x: W / 2, y: clamp(H / 2 + (d.texts.length % 5) * 90, 0, H - 60), size: 110, color: '#ffffff', font: 'sans', bold: true }] }))
    setTool('move')
    setPicked(id)
    requestAnimationFrame(() => words.current?.querySelector('textarea')?.select())
  }
  const removeText = (id) => { draw((d) => ({ texts: d.texts.filter((t) => t.id !== id) })); setPicked('photo') }
  function press2(e) {
    if (busy) return
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      return e.shiftKey ? redo() : undo()
    }
    const mid = text ?? photo
    if (tool !== 'move' || !mid) return
    if (step) {
      e.preventDefault()
      const by = e.shiftKey ? 50 : 10
      place(text ? text.id : 'photo', mid.x + step[0] * by, mid.y + step[1] * by, `keys-${picked}`)
    } else if (text && (e.key === 'Delete' || e.key === 'Backspace')) {
      e.preventDefault()
      removeText(text.id)
    }
  }
  async function choose(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setProblem('')
    setLoading(true)
    try {
      const found = await shrinkPicture(file)
      change((v) => ({ ...found, design: { ...v.design, photo: fill(found.image) } }))
      setTool('move')
      setPicked('photo')
    } catch (error) {
      setProblem(error.message)
    } finally {
      setLoading(false)
    }
  }

  const percent = (n, of) => `${(n / of) * 100}%`
  const off = busy || loading
  return (
    <div className="tile-workspace" data-testid="tile-editor">
      <div className="tile-canvas-surface">
        <div className="tile-stage">
          <canvas
            ref={canvas} className="tile-picture" width={W} height={H} tabIndex={0} role="application"
            aria-label="Your tile. Arrow keys move the chosen text or photo." data-testid="tile-canvas" data-tool={tool}
            onPointerDown={press} onPointerMove={slide} onPointerUp={release} onPointerCancel={release} onKeyDown={press2}
          />
          {box && (
            <>
              {text && <div className="tile-box" style={{ left: percent(box.x, W), top: percent(box.y, H), width: percent(box.width, W), height: percent(box.height, H) }} />}
              <div
                className="tile-handle" data-testid="tile-handle" title="Drag to resize"
                style={{ left: percent(clamp(box.x + box.width, 30, W - 22), W), top: percent(clamp(box.y + box.height, 30, H - 22), H) }}
                onPointerDown={grab} onPointerMove={slide} onPointerUp={release} onPointerCancel={release}
              />
            </>
          )}
        </div>
      </div>

      <aside className="tile-sidebar">
        <fieldset className="tile-controls" disabled={off}>
          <div className="tile-group">
            <p className="tile-group-title">Tools and history</p>
            <div className="quiz-actions tile-tools-row" role="group" aria-label="Tools">
              <Button className="studio-btn-compact" aria-pressed={tool === 'move'} onClick={() => setTool('move')}>Move</Button>
              <Button className="studio-btn-compact" aria-pressed={tool === 'brush'} onClick={() => setTool('brush')}>Brush</Button>
              <Button className="studio-btn-compact" disabled={design.texts.length >= LIMITS.texts} onClick={addText}>Add text</Button>
              <Button className="studio-btn-compact" disabled={!state.past.length} onClick={undo}>Undo</Button>
              <Button className="studio-btn-compact" disabled={!state.next.length} onClick={redo}>Redo</Button>
            </div>
          </div>

          {tool === 'brush' ? (
            <div className="tile-group" role="group" aria-label="Brush">
              <p className="tile-group-title">Brush</p>
              <Colour label="Brush colour" value={brush.color} onChange={(color) => setBrush({ ...brush, color })} />
              <Size label="Brush size" value={brush.width} range={LIMITS.brush} onChange={(width) => setBrush({ ...brush, width: Math.round(width) })} />
              <Button className="studio-btn-compact" look="quiet-danger" disabled={!design.strokes.length} onClick={() => draw(() => ({ strokes: [] }))}>Clear drawing</Button>
            </div>
          ) : text ? (
            <div className="tile-group" role="group" aria-label="Text" ref={words}>
              <p className="tile-group-title">Text</p>
              <Field id="tile-text" label="Text" as="textarea" rows={2} maxLength={LIMITS.text} value={text.text} onChange={(e) => setText(text.id, () => ({ text: e.target.value }), `text-${text.id}`)} onBlur={settle} />
              <Size label="Text size" value={text.size} range={LIMITS.size} onChange={(size) => resize(text.id, size, `size-${text.id}`)} onDone={settle} />
              <Colour label="Text colour" value={text.color} onChange={(color) => setText(text.id, () => ({ color }), `colour-${text.id}`)} />
              <div className="quiz-actions" style={{ marginTop: 12 }}>
                {Object.entries(FONTS).map(([font, { name, css }]) => (
                  <Button key={font} className="studio-btn-compact" aria-pressed={text.font === font} style={{ fontFamily: css }} onClick={() => setText(text.id, () => ({ font }))}>{name}</Button>
                ))}
                <Button className="studio-btn-compact" aria-pressed={text.bold} onClick={() => setText(text.id, (t) => ({ bold: !t.bold }))}>Bold</Button>
                <Button className="studio-btn-compact" look="quiet-danger" onClick={() => removeText(text.id)}>Delete text</Button>
              </div>
            </div>
          ) : (
            <div className="tile-group" role="group" aria-label="Photo and background">
              <p className="tile-group-title">Photo and background</p>
              {photo && <Size label="Photo size" value={photo.width} range={photoRange} onChange={(width) => resize('photo', width, 'size-photo')} onDone={settle} />}
              <div className="quiz-actions" style={{ marginBottom: 12 }}>
                {photo && <Button className="studio-btn-compact" onClick={() => setPhoto(() => fill(image))}>Fill the tile</Button>}
                {photo && <Button className="studio-btn-compact" onClick={() => setPhoto(() => fit(image))}>Show whole photo</Button>}
                <Button className="studio-btn-compact" onClick={() => input.current.click()}>{loading ? 'Opening…' : photo ? 'Change photo' : 'Choose photo'}</Button>
                {photo && <Button className="studio-btn-compact" look="quiet-danger" onClick={() => draw(() => ({ photo: null }))}>Remove photo</Button>}
                <input ref={input} type="file" accept="image/*" hidden onChange={choose} data-testid="tile-photo" />
              </div>
              <Colour label="Background" value={design.background} onChange={(background) => draw(() => ({ background }), 'background')} />
            </div>
          )}
        </fieldset>

        <div className="quiz-actions tile-done">
          <ConfirmButton look="quiet" skip={!state.past.length} confirm="Lose changes?" disabled={off} onConfirm={onCancel}>Cancel</ConfirmButton>
          <ConfirmButton look="primary" skip={!confirm} confirm={confirm} disabled={off} onConfirm={() => onSave(now)}>{busy ? 'Saving…' : saveLabel}</ConfirmButton>
        </div>
      </aside>
    </div>
  )
}
