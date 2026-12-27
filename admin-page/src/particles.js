// Single-canvas fixed-pool 2D particle + dotted-wave engine for AWS SBG Studio.
// Zero per-frame allocations; time-based damping; pauses completely when tab is hidden or reduced motion is enabled.

export function createParticleSystem(canvas, { wave = true, particles = true } = {}) {
  if (!canvas) return null
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const isMobile = window.innerWidth < 700
  const MAX_POOL = particles ? (isMobile ? 160 : 340) : 0
  const AMBIENT_COUNT = 0

  const pool = Array.from({ length: MAX_POOL }, () => ({
    active: false,
    ambient: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    tx: 0,
    ty: 0,
    attract: false,
    damp: 2.6,
    life: 0,
    maxLife: 1,
    size: 2,
    color: '#ff9900',
    alpha: 1,
  }))

  let width = 0
  let height = 0
  let dpr = 1
  let rafId = 0
  let running = false
  let paused = document.hidden
  let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let lastTime = 0
  let wavePhase = 0.65

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    width = window.innerWidth
    height = window.innerHeight
    canvas.width = Math.max(1, Math.floor(width * dpr))
    canvas.height = Math.max(1, Math.floor(height * dpr))
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (reducedMotion && wave) {
      ctx.clearRect(0, 0, width, height)
      drawWave(wavePhase)
    }
  }

  function seedAmbient() {
    for (let i = 0; i < AMBIENT_COUNT; i++) {
      const p = pool[i]
      p.active = true
      p.ambient = true
      p.x = Math.random() * width
      p.y = Math.random() * height
      p.vx = (Math.random() - 0.5) * 10
      p.vy = -4 - Math.random() * 10
      p.attract = false
      p.life = 0
      p.maxLife = 1
      p.size = 1.1 + Math.random() * 1.1
      p.color = i % 3 === 0 ? '#ff9900' : '#cba6ff'
      p.alpha = 0.1 + Math.random() * 0.14
    }
  }

  function drawWave(phase) {
    if (!wave || !width || !height) return
    const isLight = document.documentElement.dataset.theme === 'light'
    const rows = isMobile ? 16 : 24
    const cols = isMobile ? 38 : 68
    const topY = height * 0.48
    const spanY = height * 0.54
    const ampScale = Math.min(1, width / 900) * 0.45 + 0.55

    const violet = isLight ? '#7c3aed' : '#b78aff'
    const orange = isLight ? '#d96b00' : '#ff9900'
    const buckets = [
      { color: violet, alpha: isLight ? 0.08 : 0.11, pts: [] },
      { color: violet, alpha: isLight ? 0.15 : 0.21, pts: [] },
      { color: violet, alpha: isLight ? 0.24 : 0.34, pts: [] },
      { color: violet, alpha: isLight ? 0.34 : 0.48, pts: [] },
      { color: orange, alpha: isLight ? 0.12 : 0.17, pts: [] },
      { color: orange, alpha: isLight ? 0.22 : 0.32, pts: [] },
      { color: orange, alpha: isLight ? 0.34 : 0.46, pts: [] },
    ]

    for (let r = 0; r < rows; r++) {
      const rowT = r / (rows - 1)
      const persp = Math.pow(rowT, 1.55)
      const baseY = topY + persp * spanY
      const edgeFade = Math.sin(Math.min(1, rowT * 1.15) * Math.PI * 0.5) * (1 - Math.pow(rowT, 3) * 0.32)
      const dotR = 0.85 + rowT * 1.35

      for (let c = 0; c < cols; c++) {
        const nx = c / (cols - 1)
        const x = (nx - 0.5) * width * (1.04 + rowT * 0.18) + width * 0.5
        if (x < -12 || x > width + 12) continue

        // Flowing dual-crest horizon wave clearly readable as a wave in still frames.
        const w1 = Math.sin(nx * 4.8 + phase + r * 0.32) * (14 + rowT * 34) * ampScale
        const w2 = Math.cos(nx * 2.6 - phase * 0.6 + r * 0.21) * (8 + rowT * 18) * ampScale
        const y = baseY + w1 + w2
        if (y < topY * 0.82 || y > height + 10) continue

        const crest = Math.pow(0.5 + 0.5 * Math.sin(nx * 4.8 + phase + r * 0.32), 1.35)
        const sideMask = Math.sin(nx * Math.PI)
        const alpha = (0.06 + crest * 0.36) * edgeFade * (0.3 + 0.7 * sideMask)
        if (alpha < 0.035) continue

        const warm = rowT > 0.38 && crest > 0.52 && nx > 0.16 && nx < 0.88
        const level = warm
          ? (alpha > 0.30 ? 6 : alpha > 0.18 ? 5 : 4)
          : (alpha > 0.32 ? 3 : alpha > 0.20 ? 2 : alpha > 0.11 ? 1 : 0)
        buckets[level].pts.push(x, y, dotR)
      }
    }

    for (let b = 0; b < buckets.length; b++) {
      const { color, alpha, pts } = buckets[b]
      if (!pts.length) continue
      ctx.globalAlpha = alpha
      ctx.fillStyle = color
      ctx.beginPath()
      for (let i = 0; i < pts.length; i += 3) {
        const x = pts[i]
        const y = pts[i + 1]
        const r = pts[i + 2]
        ctx.moveTo(x + r, y)
        ctx.arc(x, y, r, 0, Math.PI * 2)
      }
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  function findSlot() {
    for (let i = AMBIENT_COUNT; i < MAX_POOL; i++) {
      if (!pool[i].active) return pool[i]
    }
    return null
  }

  function edgeBurst(rect, color, count = 28, speed = 190) {
    if (reducedMotion || !rect || !particles) return
    const n = isMobile ? Math.ceil(count * 0.65) : count
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    for (let i = 0; i < n; i++) {
      const p = findSlot()
      if (!p) break
      const side = i % 4
      let x, y
      if (side === 0) {
        x = rect.left + Math.random() * rect.width
        y = rect.top
      } else if (side === 1) {
        x = rect.right
        y = rect.top + Math.random() * rect.height
      } else if (side === 2) {
        x = rect.left + Math.random() * rect.width
        y = rect.bottom
      } else {
        x = rect.left
        y = rect.top + Math.random() * rect.height
      }
      const baseAngle = Math.atan2(y - cy, x - cx)
      const angle = baseAngle + (Math.random() - 0.5) * 0.55
      const mag = speed * (0.6 + Math.random() * 0.65)
      p.active = true
      p.ambient = false
      p.attract = false
      p.damp = 2.2
      p.x = x
      p.y = y
      p.vx = Math.cos(angle) * mag
      p.vy = Math.sin(angle) * mag
      p.life = 0
      p.maxLife = 0.55 + Math.random() * 0.35
      p.size = 2.0 + Math.random() * 2.2
      p.color = color
      p.alpha = 0.95
    }
  }

  function burst(x, y, color, count = 20, speed = 160) {
    if (reducedMotion || !particles) return
    const n = isMobile ? Math.ceil(count * 0.65) : count
    for (let i = 0; i < n; i++) {
      const p = findSlot()
      if (!p) break
      const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.35
      const mag = speed * (0.55 + Math.random() * 0.65)
      p.active = true
      p.ambient = false
      p.attract = false
      p.damp = 2.3
      p.x = x
      p.y = y
      p.vx = Math.cos(angle) * mag
      p.vy = Math.sin(angle) * mag
      p.life = 0
      p.maxLife = 0.55 + Math.random() * 0.35
      p.size = 1.8 + Math.random() * 2.0
      p.color = color
      p.alpha = 0.92
    }
  }

  function ringBurst(x, y, color, count = 48, startRadius = 90, speed = 280) {
    if (reducedMotion || !particles) return
    const n = isMobile ? Math.ceil(count * 0.65) : count
    for (let i = 0; i < n; i++) {
      const p = findSlot()
      if (!p) break
      const angle = (Math.PI * 2 * i) / n
      const mag = speed * (0.85 + Math.random() * 0.3)
      p.active = true
      p.ambient = false
      p.attract = false
      p.damp = 1.8
      p.x = x + Math.cos(angle) * startRadius
      p.y = y + Math.sin(angle) * startRadius
      p.vx = Math.cos(angle) * mag
      p.vy = Math.sin(angle) * mag
      p.life = 0
      p.maxLife = 0.65 + Math.random() * 0.3
      p.size = 2.2 + Math.random() * 2.2
      p.color = color
      p.alpha = 0.98
    }
  }

  function edgeRise(rect, color, count = 3) {
    if (reducedMotion || !rect || !particles) return
    for (let i = 0; i < count; i++) {
      const p = findSlot()
      if (!p) break
      const onSide = Math.random() < 0.5
      p.active = true
      p.ambient = false
      p.attract = false
      p.damp = 1.4
      p.x = onSide
        ? (Math.random() < 0.5 ? rect.left - 2 : rect.right + 2)
        : rect.left + Math.random() * rect.width
      p.y = onSide
        ? rect.top + Math.random() * rect.height
        : (Math.random() < 0.5 ? rect.top - 2 : rect.bottom + 2)
      p.vx = (Math.random() - 0.5) * 32
      p.vy = -42 - Math.random() * 48
      p.life = 0
      p.maxLife = 0.55 + Math.random() * 0.4
      p.size = 1.8 + Math.random() * 1.8
      p.color = color
      p.alpha = 0.9
    }
  }

  function pullToward(rect, tx, ty, color, count = 26) {
    if (reducedMotion || !rect || !particles) return
    const n = isMobile ? Math.ceil(count * 0.65) : count
    for (let i = 0; i < n; i++) {
      const p = findSlot()
      if (!p) break
      p.active = true
      p.ambient = false
      p.attract = true
      p.damp = 3.2
      p.x = rect.left + Math.random() * rect.width
      p.y = rect.top + Math.random() * rect.height
      p.tx = tx
      p.ty = ty
      p.vx = (Math.random() - 0.5) * 120
      p.vy = (Math.random() - 0.5) * 120
      p.life = 0
      p.maxLife = 0.65 + Math.random() * 0.25
      p.size = 2.0 + Math.random() * 2.0
      p.color = color
      p.alpha = 0.92
    }
  }

  function clearBursts() {
    for (let i = AMBIENT_COUNT; i < MAX_POOL; i++) {
      pool[i].active = false
    }
  }

  function tick(now) {
    if (!running) return
    if (paused || reducedMotion) {
      rafId = 0
      return
    }
    rafId = requestAnimationFrame(tick)

    const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016
    lastTime = now
    wavePhase += dt * 0.34
    ctx.clearRect(0, 0, width, height)

    drawWave(wavePhase)

    for (let i = 0; i < MAX_POOL; i++) {
      const p = pool[i]
      if (!p.active) continue

      if (p.ambient) {
        p.x += p.vx * dt
        p.y += p.vy * dt
        if (p.y < -10) p.y = height + 10
        if (p.x < -10) p.x = width + 10
        if (p.x > width + 10) p.x = -10
        ctx.globalAlpha = p.alpha
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
        ctx.fill()
        continue
      }

      p.life += dt
      if (p.life >= p.maxLife) {
        p.active = false
        continue
      }

      const damp = Math.exp(-p.damp * dt)
      if (p.attract) {
        const dx = p.tx - p.x
        const dy = p.ty - p.y
        p.vx += dx * 12 * dt
        p.vy += dy * 12 * dt
      }
      p.vx *= damp
      p.vy *= damp

      p.x += p.vx * dt
      p.y += p.vy * dt
      const t = p.life / p.maxLife
      ctx.globalAlpha = p.alpha * (1 - t)
      ctx.fillStyle = p.color
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size * (1 - t * 0.35), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  function startLoop() {
    if (!running || paused || reducedMotion || rafId) return
    lastTime = performance.now()
    rafId = requestAnimationFrame(tick)
  }

  function onVisibility() {
    paused = document.hidden
    if (!paused) {
      startLoop()
    } else if (rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
  }

  function setReducedMotion(value) {
    reducedMotion = value
    if (reducedMotion) {
      if (rafId) {
        cancelAnimationFrame(rafId)
        rafId = 0
      }
      clearBursts()
      ctx.clearRect(0, 0, width, height)
      if (wave) drawWave(wavePhase)
    } else {
      startLoop()
    }
  }

  function onThemeChange() {
    if (reducedMotion && wave) {
      ctx.clearRect(0, 0, width, height)
      drawWave(wavePhase)
    }
  }

  resize()
  seedAmbient()
  window.addEventListener('resize', resize)
  window.addEventListener('studio-theme-change', onThemeChange)
  document.addEventListener('visibilitychange', onVisibility)
  running = true
  if (reducedMotion && wave) {
    ctx.clearRect(0, 0, width, height)
    drawWave(wavePhase)
  } else {
    startLoop()
  }

  return {
    edgeBurst,
    burst,
    ringBurst,
    edgeRise,
    pullToward,
    setReducedMotion,
    destroy() {
      running = false
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('studio-theme-change', onThemeChange)
      document.removeEventListener('visibilitychange', onVisibility)
      ctx.clearRect(0, 0, width, height)
    },
  }
}
