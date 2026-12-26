import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createParticleSystem } from './particles'

const CARDS = [
  {
    id: 'testing-env',
    label: 'Create a testing environment',
    color: '#ff9900',
    num: '01',
    icon: (
      <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="4" y="6" width="28" height="24" rx="3" />
        <path d="M4 13h28" />
        <path d="M11 19l4 3-4 3" />
        <path d="M18 25h7" />
      </svg>
    ),
  },
  {
    id: 'upload-blog',
    label: 'Upload a blog',
    color: '#b497ff',
    num: '02',
    icon: (
      <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8 5h14l6 6v20H8V5z" />
        <path d="M22 5v6h6" />
        <path d="M13 17h10" />
        <path d="M13 22h10" />
        <path d="M13 27h6" />
      </svg>
    ),
  },
  {
    id: 'gallery-updation',
    label: 'Gallery updation',
    color: '#8bcbff',
    num: '03',
    icon: (
      <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="4" y="7" width="28" height="22" rx="3" />
        <circle cx="13" cy="14" r="2.5" />
        <path d="M5 26l8-7 6 5 4-3 8 5" />
      </svg>
    ),
  },
  {
    id: 'showcase-event',
    label: 'Showcase an event',
    color: '#9de5c6',
    num: '04',
    icon: (
      <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="5" y="8" width="26" height="23" rx="3" />
        <path d="M12 5v5M24 5v5M5 15h26" />
        <path d="M18 19l1.8 3.5 3.7.5-2.7 2.6.6 3.7-3.4-1.8-3.4 1.8.6-3.7-2.7-2.6 3.7-.5L18 19z" />
      </svg>
    ),
  },
]

function ClubMarkSvg() {
  return (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <rect x="14" y="14" width="36" height="36" rx="4" />
      <path d="M22 8v6M32 8v6M42 8v6M22 50v6M32 50v6M42 50v6M8 22h6M8 32h6M8 42h6M50 22h6M50 32h6M50 42h6" />
    </svg>
  )
}

export default function CardStage({ admin, onLogout }) {
  const [stage, setStage] = useState('dealing')
  const [hoverReady, setHoverReady] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(null)
  const [announcement, setAnnouncement] = useState('')

  const stageRef = useRef('dealing')
  const selectedRef = useRef(null)
  const lastOpenedRef = useRef(null)
  const canvasRef = useRef(null)
  const particleRef = useRef(null)
  const slotRefs = useRef([])
  const card3dRefs = useRef([])
  const frontBtnRefs = useRef([])
  const backBtnRefs = useRef([])
  const dealAnimsRef = useRef([])
  const selAnimsRef = useRef([])
  const timersRef = useRef([])
  const hoverTimerRef = useRef(0)
  const dealRafRef = useRef(0)
  const openingTokenRef = useRef(0)
  const closingTokenRef = useRef(0)
  const pendingReturnFocusRef = useRef(null)
  const chosenAnimRef = useRef(null)
  const chosenKeyframesRef = useRef(null)

  const setStageSync = (next) => {
    stageRef.current = next
    setStage(next)
    if (next !== 'ready') setHoverReady(false)
  }

  const clearTimers = () => {
    timersRef.current.forEach((id) => clearTimeout(id))
    timersRef.current = []
    if (dealRafRef.current) {
      cancelAnimationFrame(dealRafRef.current)
      dealRafRef.current = 0
    }
    if (hoverTimerRef.current) {
      clearInterval(hoverTimerRef.current)
      hoverTimerRef.current = 0
    }
  }

  const cancelAnims = (listRef) => {
    listRef.current.forEach((a) => {
      try {
        a.cancel()
      } catch {
        // Ignore already-cancelled animations
      }
    })
    listRef.current = []
  }

  const isReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    const sys = createParticleSystem(canvasRef.current)
    particleRef.current = sys

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMqChange = (e) => sys?.setReducedMotion(e.matches)
    mq.addEventListener('change', onMqChange)

    return () => {
      mq.removeEventListener('change', onMqChange)
      clearTimers()
      cancelAnims(dealAnimsRef)
      cancelAnims(selAnimsRef)
      sys?.destroy()
      particleRef.current = null
    }
  }, [])

  // Initial deck + deal animation (plays once after login/refresh)
  // Place cards in a visible face-down deck synchronously before paint, then wait 2 frames before dealing.
  useLayoutEffect(() => {
    const reduced = isReducedMotion()
    const cards3d = card3dRefs.current.filter(Boolean)
    const slots = slotRefs.current.filter(Boolean)
    if (cards3d.length !== CARDS.length || slots.length !== CARDS.length) {
      setStageSync('ready')
      return undefined
    }

    if (reduced) {
      slots.forEach((el) => {
        const anim = el.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 180,
          fill: 'forwards',
          easing: 'ease-out',
        })
        dealAnimsRef.current.push(anim)
      })
      const t = setTimeout(() => {
        cancelAnims(dealAnimsRef)
        setStageSync('ready')
      }, 200)
      timersRef.current.push(t)
      return () => {
        clearTimers()
        cancelAnims(dealAnimsRef)
      }
    }

    const centerX = window.innerWidth / 2
    const centerY = window.innerHeight / 2

    const offsets = cards3d.map((el, i) => {
      const rect = el.getBoundingClientRect()
      const dx = centerX - (rect.left + rect.width / 2) + i * 2
      const dy = centerY - (rect.top + rect.height / 2) - i * 2
      return { dx, dy, rect }
    })

    // Hold visible face-down deck in the center immediately before the first paint
    cards3d.forEach((el, i) => {
      const { dx, dy } = offsets[i]
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(0.84) rotateY(180deg)`
    })

    // Wait 2 drawn frames so the browser has painted the face-down deck cleanly
    dealRafRef.current = requestAnimationFrame(() => {
      dealRafRef.current = requestAnimationFrame(() => {
        if (stageRef.current !== 'dealing') return

        cards3d.forEach((el, i) => {
          const { dx, dy } = offsets[i]
          const arcY = -56 - (i % 2) * 20
          const deckHoldMs = 200
          const delay = deckHoldMs + i * 170
          const duration = 950

          const anim = el.animate(
            [
              {
                transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.84) rotateY(180deg)`,
                easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
              },
              {
                offset: 0.48,
                transform: `translate3d(${dx * 0.28}px, ${dy * 0.28 + arcY}px, 0) scale(1.03) rotateY(88deg)`,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              },
              {
                offset: 0.84,
                transform: 'translate3d(0, 7px, 0) scale(0.99) rotateY(-4deg)',
                easing: 'ease-out',
              },
              {
                transform: 'translate3d(0, 0, 0) scale(1) rotateY(0deg)',
              },
            ],
            {
              duration,
              delay,
              fill: 'both',
            }
          )
          dealAnimsRef.current.push(anim)

          const burstTimer = setTimeout(() => {
            if (stageRef.current !== 'dealing') return
            particleRef.current?.edgeBurst(el.getBoundingClientRect(), CARDS[i].color, 28, 195)
          }, delay + Math.round(duration * 0.82))
          timersRef.current.push(burstTimer)
        })

        // Total deal time ~1660 ms (within 1.5 - 1.8s)
        const finishTimer = setTimeout(() => {
          cards3d.forEach((el) => {
            el.style.transform = ''
          })
          cancelAnims(dealAnimsRef)
          setStageSync('ready')
        }, 1680)
        timersRef.current.push(finishTimer)
      })
    })

    return () => {
      cards3d.forEach((el) => {
        el.style.transform = ''
      })
      clearTimers()
      cancelAnims(dealAnimsRef)
    }
  }, [])

  function resetCardTilt(el) {
    if (!el) return
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
    el.style.setProperty('--gx', '50%')
    el.style.setProperty('--gy', '50%')
  }

  function startEdgeParticles(el, color) {
    if (hoverTimerRef.current) clearInterval(hoverTimerRef.current)
    if (isReducedMotion()) return
    hoverTimerRef.current = setInterval(() => {
      if (stageRef.current !== 'ready' || !el) return
      particleRef.current?.edgeRise(el.getBoundingClientRect(), color, 3)
    }, 105)
  }

  function stopEdgeParticles() {
    if (hoverTimerRef.current) {
      clearInterval(hoverTimerRef.current)
      hoverTimerRef.current = 0
    }
  }

  function handlePointerMove(e, i) {
    if (stageRef.current !== 'ready' || isReducedMotion() || e.pointerType === 'touch') return
    const el = card3dRefs.current[i]
    if (!el) return
    const rect = el.getBoundingClientRect()
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
    const ry = (px - 0.5) * 14
    const rx = (0.5 - py) * 14
    el.style.setProperty('--rx', `${rx.toFixed(2)}deg`)
    el.style.setProperty('--ry', `${ry.toFixed(2)}deg`)
    el.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`)
    el.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`)
  }

  function handleCardEnter(e, i) {
    if (stageRef.current !== 'ready' || e.pointerType === 'touch') return
    startEdgeParticles(card3dRefs.current[i], CARDS[i].color)
  }

  function handleCardLeave(i) {
    resetCardTilt(card3dRefs.current[i])
    stopEdgeParticles()
  }

  function handleCardTouch(e, i) {
    if (stageRef.current !== 'ready' || e.pointerType !== 'touch') return
    const rect = card3dRefs.current[i]?.getBoundingClientRect()
    if (rect) {
      particleRef.current?.edgeBurst(rect, CARDS[i].color, 18, 130)
    }
  }

  function openCard(i) {
    if (stageRef.current !== 'ready') return
    const startRaw = card3dRefs.current[i] ? getComputedStyle(card3dRefs.current[i]).transform : 'none'
    const startTransform = startRaw && startRaw !== 'none' ? startRaw : 'translate3d(0, 0, 0) scale(1) rotateY(0deg)'
    clearTimers()
    cancelAnims(selAnimsRef)
    chosenAnimRef.current = null
    chosenKeyframesRef.current = null
    stopEdgeParticles()
    card3dRefs.current.forEach(resetCardTilt)

    selectedRef.current = i
    lastOpenedRef.current = i
    setSelectedIndex(i)
    setStageSync('opening')

    const reduced = isReducedMotion()
    const cards3d = card3dRefs.current
    const slots = slotRefs.current

    if (reduced) {
      slots.forEach((slot, idx) => {
        if (!slot || idx === i) return
        const anim = slot.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 150,
          fill: 'forwards',
          easing: 'ease-out',
        })
        selAnimsRef.current.push(anim)
      })
      const t = setTimeout(() => {
        if (stageRef.current !== 'opening') return
        setStageSync('open')
        setAnnouncement(`${CARDS[i].label}. TBA.`)
        requestAnimationFrame(() => backBtnRefs.current[i]?.focus())
      }, 160)
      timersRef.current.push(t)
      return
    }

    const cx = window.innerWidth / 2
    const cy = window.innerHeight / 2
    const chosenRect = cards3d[i]?.getBoundingClientRect()
    const chosenScale = chosenRect
      ? Math.min(1.22, (window.innerWidth * 0.82) / chosenRect.width, (window.innerHeight * 0.72) / chosenRect.height)
      : 1.15
    const openToken = ++openingTokenRef.current
    let chosenAnim = null

    cards3d.forEach((el, idx) => {
      const slot = slots[idx]
      if (!el || !slot) return
      const rect = el.getBoundingClientRect()
      const cardCx = rect.left + rect.width / 2
      const cardCy = rect.top + rect.height / 2

      if (idx === i) {
        const dx = cx - cardCx
        const dy = cy - cardCy
        // Only transform is animated on .card-3d; opacity stays 1 so 3D backface-visibility never flattens.
        const keyframes = [
          {
            transform: startTransform,
            easing: 'ease-out',
          },
          {
            offset: 0.14,
            transform: 'translate3d(0, 0, 0) scale(0.95) rotateY(0deg)',
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          },
          {
            offset: 0.62,
            transform: `translate3d(${dx}px, ${dy}px, 0) scale(${chosenScale}) rotateY(75deg)`,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          },
          {
            transform: `translate3d(${dx}px, ${dy}px, 0) scale(${chosenScale}) rotateY(180deg)`,
          },
        ]
        chosenAnim = el.animate(keyframes, { duration: 1120, fill: 'forwards' })
        chosenAnimRef.current = chosenAnim
        chosenKeyframesRef.current = keyframes
        selAnimsRef.current.push(chosenAnim)
      } else {
        const awayX = (cardCx - cx) * 1.55 || (idx < i ? -280 : 280)
        const awayY = (cardCy - cy) * 1.35 - 100
        particleRef.current?.pullToward(rect, cx, cy, CARDS[idx].color, 26)
        const moveAnim = el.animate(
          [
            { transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)' },
            {
              transform: `translate3d(${awayX}px, ${awayY}px, 0) scale(0.68) rotate(${idx < i ? -14 : 14}deg)`,
            },
          ],
          { duration: 760, easing: 'cubic-bezier(0.4, 0, 0.8, 0.6)', fill: 'forwards' }
        )
        // Fade happens on the outer .card-slot, never on a 3D-preserving element.
        const fadeAnim = slot.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 620,
          delay: 120,
          easing: 'ease-out',
          fill: 'forwards',
        })
        selAnimsRef.current.push(moveAnim, fadeAnim)
      }
    })

    const ringRadius = chosenRect ? Math.min(chosenRect.width, chosenRect.height) * chosenScale * 0.46 : 95
    const ringTimer = setTimeout(() => {
      if (stageRef.current !== 'opening' || openingTokenRef.current !== openToken) return
      particleRef.current?.ringBurst(cx, cy, CARDS[i].color, 48, ringRadius, 280)
    }, 760)
    timersRef.current.push(ringTimer)

    const finishOpen = () => {
      if (stageRef.current !== 'opening' || openingTokenRef.current !== openToken) return
      setStageSync('open')
      setAnnouncement(`${CARDS[i].label}. TBA.`)
    }
    if (chosenAnim) {
      chosenAnim.finished.then(finishOpen, () => {})
    } else {
      const openTimer = setTimeout(finishOpen, 1150)
      timersRef.current.push(openTimer)
    }
  }

  function finishClose(idx, token) {
    if (closingTokenRef.current !== token) return
    cancelAnims(selAnimsRef)
    chosenAnimRef.current = null
    chosenKeyframesRef.current = null
    selectedRef.current = null
    setSelectedIndex(null)
    if (idx !== null && idx !== undefined) {
      pendingReturnFocusRef.current = idx
    }
    setStageSync('ready')
  }

  useEffect(() => {
    if (stage === 'open' && selectedIndex !== null) {
      backBtnRefs.current[selectedIndex]?.focus()
    } else if (stage === 'ready') {
      const raf = requestAnimationFrame(() => setHoverReady(true))
      if (pendingReturnFocusRef.current !== null) {
        const idx = pendingReturnFocusRef.current
        pendingReturnFocusRef.current = null
        frontBtnRefs.current[idx]?.focus()
      }
      return () => cancelAnimationFrame(raf)
    }
    return undefined
  }, [stage, selectedIndex])

  function closeCard() {
    if (stageRef.current !== 'open' && stageRef.current !== 'opening') return
    clearTimers()

    const idx = selectedRef.current ?? lastOpenedRef.current
    const token = ++closingTokenRef.current
    setStageSync('closing')
    setAnnouncement('')

    const anims = selAnimsRef.current
    if (anims.length === 0) {
      finishClose(idx, token)
      return
    }

    if (chosenAnimRef.current && chosenKeyframesRef.current) {
      const progress = chosenAnimRef.current.effect?.getComputedTiming?.().progress ?? 0
      if (progress >= 0.14) {
        const nextFrames = [...chosenKeyframesRef.current]
        nextFrames[0] = { ...nextFrames[0], transform: 'translate3d(0, 0, 0) scale(1) rotateY(0deg)' }
        chosenAnimRef.current.effect.setKeyframes(nextFrames)
      }
    }

    // Reverse every running or finished selection animation from its exact current frame
    anims.forEach((a) => {
      try {
        a.reverse()
      } catch {
        // Ignore if already finished/cancelled
      }
    })

    const rect = card3dRefs.current[idx]?.getBoundingClientRect()
    if (rect && !isReducedMotion()) {
      particleRef.current?.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, CARDS[idx].color, 18, 140)
    }

    const maxWait = isReducedMotion() ? 240 : 1250
    const fallbackTimer = setTimeout(() => finishClose(idx, token), maxWait)
    timersRef.current.push(fallbackTimer)

    Promise.all(anims.map((a) => a.finished.catch(() => {}))).then(() => {
      clearTimeout(fallbackTimer)
      finishClose(idx, token)
    })
  }

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && (stageRef.current === 'open' || stageRef.current === 'opening')) {
        e.preventDefault()
        closeCard()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <main
      className="studio-stage"
      data-testid="dashboard"
      data-stage={stage}
      data-hover-ready={hoverReady ? 'true' : 'false'}
    >
      <canvas ref={canvasRef} className="studio-particles" aria-hidden="true" />

      <header className="stage-header">
        <div className="stage-brand">
          <p className="studio-eyebrow">AWS SBG VIT Vellore</p>
          <h1>AWS SBG Studio</h1>
          <p className="studio-admin-name">{admin.name}</p>
        </div>
        <button
          type="button"
          className="studio-btn studio-btn-secondary"
          onClick={() => {
            clearTimers()
            cancelAnims(dealAnimsRef)
            cancelAnims(selAnimsRef)
            onLogout()
          }}
          data-testid="logout"
        >
          Log out
        </button>
      </header>

      <div className="stage-arena">
        <div className="card-grid">
          {CARDS.map((card, i) => {
            const isSelected = selectedIndex === i
            const showTbaBack = isSelected && (stage === 'opening' || stage === 'open' || stage === 'closing')
            const backVisible = isSelected && stage === 'open'
            const frontInteractive = stage === 'ready'

            return (
              <div
                key={card.id}
                ref={(el) => {
                  slotRefs.current[i] = el
                }}
                className={'card-slot' + (isSelected ? ' is-selected' : '')}
                style={{ '--card-accent': card.color }}
              >
                <div
                  ref={(el) => {
                    card3dRefs.current[i] = el
                  }}
                  className="card-3d"
                  onPointerEnter={(e) => handleCardEnter(e, i)}
                  onPointerMove={(e) => handlePointerMove(e, i)}
                  onPointerLeave={() => handleCardLeave(i)}
                  onPointerDown={(e) => handleCardTouch(e, i)}
                >
                  <button
                    ref={(el) => {
                      frontBtnRefs.current[i] = el
                    }}
                    type="button"
                    className="card-face card-front"
                    disabled={!frontInteractive}
                    tabIndex={frontInteractive ? 0 : -1}
                    aria-hidden={!frontInteractive}
                    onClick={() => openCard(i)}
                    onFocus={() => startEdgeParticles(card3dRefs.current[i], card.color)}
                    onBlur={() => stopEdgeParticles()}
                    data-testid="studio-card"
                  >
                    <span className="card-sheen" aria-hidden="true" />
                    <span className="card-top">
                      <span className="card-num">{card.num}</span>
                      <span className="card-dot" aria-hidden="true" />
                    </span>
                    <span className="card-icon">{card.icon}</span>
                    <span className="card-label">{card.label}</span>
                  </button>

                  <div
                    className={'card-face card-back' + (showTbaBack ? ' is-tba' : '')}
                    aria-hidden={!backVisible}
                    data-testid={showTbaBack ? 'card-tba' : undefined}
                  >
                    {showTbaBack ? (
                      <div className="card-tba-inner">
                        <p className="card-tba-label">{card.label}</p>
                        <h2 className="card-tba-title">TBA</h2>
                        <button
                          ref={(el) => {
                            backBtnRefs.current[i] = el
                          }}
                          type="button"
                          className="studio-btn studio-btn-secondary card-tba-back"
                          tabIndex={backVisible ? 0 : -1}
                          onClick={closeCard}
                          data-testid="card-back"
                        >
                          Back
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="card-back-pattern" aria-hidden="true" />
                        <span className="card-back-mark" aria-hidden="true">
                          <ClubMarkSvg />
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
    </main>
  )
}
