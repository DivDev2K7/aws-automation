// Single-canvas fixed-pool 2D particle engine for AWS SBG Studio.
// Zero per-frame allocations; time-based damping; pauses when tab is hidden.

export function createParticleSystem(canvas) {
  if (!canvas) return null
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const isMobile = window.innerWidth < 700
  const MAX_POOL = isMobile ? 180 : 400
  const AMBIENT_COUNT = isMobile ? 16 : 28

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

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    width = window.innerWidth
    height = window.innerHeight
    canvas.width = Math.max(1, Math.floor(width * dpr))
    canvas.height = Math.max(1, Math.floor(height * dpr))
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  function seedAmbient() {
    for (let i = 0; i < AMBIENT_COUNT; i++) {
      const p = pool[i]
      p.active = true
      p.ambient = true
      p.x = Math.random() * width
      p.y = Math.random() * height
      p.vx = (Math.random() - 0.5) * 14
      p.vy = -6 - Math.random() * 14
      p.attract = false
      p.life = 0
      p.maxLife = 1
      p.size = 1.2 + Math.random() * 1.4
      p.color = i % 4 === 0 ? '#ff9900' : i % 4 === 1 ? '#b497ff' : i % 4 === 2 ? '#8bcbff' : '#9de5c6'
      p.alpha = 0.14 + Math.random() * 0.2
    }
  }

  function findSlot() {
    for (let i = AMBIENT_COUNT; i < MAX_POOL; i++) {
      if (!pool[i].active) return pool[i]
    }
    return null
  }

  // Spawn particles along the card's edges flying outwards so they are clearly visible past the card border.
  function edgeBurst(rect, color, count = 28, speed = 190) {
    if (reducedMotion || !rect) return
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
    if (reducedMotion) return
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
    if (reducedMotion) return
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
    if (reducedMotion || !rect) return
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
    if (reducedMotion || !rect) return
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
    rafId = requestAnimationFrame(tick)
    if (paused || reducedMotion) {
      lastTime = now
      ctx.clearRect(0, 0, width, height)
      return
    }

    const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016
    lastTime = now
    ctx.clearRect(0, 0, width, height)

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

  function onVisibility() {
    paused = document.hidden
    if (!paused) lastTime = performance.now()
  }

  function setReducedMotion(value) {
    reducedMotion = value
    if (reducedMotion) {
      clearBursts()
      ctx.clearRect(0, 0, width, height)
    }
  }

  resize()
  seedAmbient()
  window.addEventListener('resize', resize)
  document.addEventListener('visibilitychange', onVisibility)
  running = true
  lastTime = performance.now()
  rafId = requestAnimationFrame(tick)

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
      document.removeEventListener('visibilitychange', onVisibility)
      ctx.clearRect(0, 0, width, height)
    },
  }
}
