import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { api } from './api'
import { pictureUrl } from './blog/picture'
import { cardsFor } from './cards'
import { StudioMarkSvg } from './icons'
import StageHeader from './StageHeader'
import { createParticleSystem } from './particles'

export default function CardStage({ admin, onLogout, onExit, onChoose }) {
  const [CARDS] = useState(() => cardsFor(admin))
  const [stage, setStage] = useState('dealing')
  const [hoverReady, setHoverReady] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(null)
  const [announcement, setAnnouncement] = useState('')
  const [option, setOption] = useState(null)
  const [covers, setCovers] = useState({})
  const [brokenImages, setBrokenImages] = useState({})

  const onExitRef = useRef(onExit)
  onExitRef.current = onExit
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

  const chosen = selectedIndex === null ? null : CARDS[selectedIndex].options.find((o) => o.label === option)

  const isReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    const sys = createParticleSystem(canvasRef.current, { wave: false, particles: true })
    particleRef.current = sys

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMqChange = (e) => sys?.setReducedMotion(e.matches)
    mq.addEventListener('change', onMqChange)

    let active = true
    const preload = (src) => {
      if (!src) return
      const img = new Image()
      img.src = src
    }
    const isAdmin = admin.role === 'admin'
    api('GET', '/blogs')
      .then((res) => {
        if (!active || !res?.blogs?.length) return
        const newest = res.blogs.find((b) => b.live) ?? res.blogs[0]
        setCovers((c) => ({ ...c, 'upload-blog': { title: newest.title } }))
        if (newest?.slug) {
          api('GET', `/blogs/${encodeURIComponent(newest.slug)}`)
            .then((full) => {
              const img = full?.content?.image ? pictureUrl(full.content.image) : null
              if (!active || !img) return
              preload(img)
              setCovers((c) => ({ ...c, 'upload-blog': { title: newest.title, image: img } }))
            })
            .catch(() => {})
        }
      })
      .catch(() => {})

    if (isAdmin) {
      api('GET', '/gallery')
        .then((res) => {
          const tile = res?.tiles?.[0]
          if (!active || !tile) return
          const image = `/api/gallery/${tile.id}`
          preload(image)
          setCovers((c) => ({ ...c, 'gallery-updation': { image, title: `${res.tiles.length} wall tiles` } }))
        })
        .catch(() => {})

      api('GET', '/events')
        .then((res) => {
          const first = res?.events?.[0]
          if (!active || !first) return
          const image = first.poster?.id ? pictureUrl(first.poster.id) : null
          preload(image)
          setCovers((c) => ({ ...c, 'showcase-event': { title: first.title, image } }))
        })
        .catch(() => {})

      api('GET', '/questions')
        .then((rows) => {
          if (!active || !Array.isArray(rows)) return
          setCovers((c) => ({ ...c, 'create-quiz': { question: rows[0]?.text || '?' } }))
        })
        .catch(() => {})
    }

    return () => {
      active = false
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

  // The opened card grows to about 330px wide on every screen, so its options stay easy to tap.
  function openScale(rect) {
    if (!rect?.width) return 1.15
    return Math.min(330 / rect.width, (window.innerWidth * 0.88) / rect.width, (window.innerHeight * 0.8) / rect.height)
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
    setOption(null)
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
      // No movement here: the card is simply shown at its opened place and size.
      const el = cards3d[i]
      const rect = el?.getBoundingClientRect()
      if (rect) {
        const dx = window.innerWidth / 2 - (rect.left + rect.width / 2)
        const dy = window.innerHeight / 2 - (rect.top + rect.height / 2)
        const place = `translate3d(${dx}px, ${dy}px, 0) scale(${openScale(rect)})`
        selAnimsRef.current.push(el.animate([{ transform: place }, { transform: place }], { duration: 1, fill: 'both' }))
      }
      const t = setTimeout(() => {
        if (stageRef.current !== 'opening') return
        setStageSync('open')
        setAnnouncement(`${CARDS[i].label}. Choose an option.`)
        requestAnimationFrame(() => backBtnRefs.current[i]?.focus())
      }, 160)
      timersRef.current.push(t)
      return
    }

    const cx = window.innerWidth / 2
    const cy = window.innerHeight / 2
    const chosenRect = cards3d[i]?.getBoundingClientRect()
    const chosenScale = openScale(chosenRect)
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
      setAnnouncement(`${CARDS[i].label}. Choose an option.`)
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
      } else if (e.key === 'Escape' && stageRef.current === 'ready') {
        e.preventDefault()
        onExitRef.current()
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

      <StageHeader
        admin={admin}
        onLogout={() => {
          clearTimers()
          cancelAnims(dealAnimsRef)
          cancelAnims(selAnimsRef)
          onLogout()
        }}
      >
        <button type="button" className="studio-btn studio-btn-secondary" onClick={onExit} data-testid="to-home">
          Dashboard
        </button>
      </StageHeader>

      <div className="stage-arena">
        <div className="card-grid" data-count={CARDS.length}>
          {CARDS.map((card, i) => {
            const isSelected = selectedIndex === i
            const showOptions = isSelected && (stage === 'opening' || stage === 'open' || stage === 'closing')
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
                    {(() => {
                      const cover = covers[card.id]
                      const img = cover?.image && !brokenImages[card.id] ? cover.image : null
                      return img ? (
                        <img
                          className="card-cover-img"
                          src={img}
                          alt=""
                          onError={() => setBrokenImages((b) => ({ ...b, [card.id]: true }))}
                        />
                      ) : null
                    })()}
                    <span className="card-cover-tint" aria-hidden="true" />
                    <span className="card-sheen" aria-hidden="true" />
                    <span className="card-top">
                      <span className="card-kind">{card.navLabel}</span>
                    </span>
                    <span className="card-cover-body">
                      {card.id === 'create-quiz' ? (
                        <span className="card-quiz-quote">
                          {covers[card.id]?.question ?? '?'}
                        </span>
                      ) : (
                        covers[card.id]?.title && <span className="card-cover-title">{covers[card.id].title}</span>
                      )}
                    </span>
                    <span className="card-copy">
                      <span className="card-label">{card.label}</span>
                      <span className="card-summary">
                        {card.options.map((o) => o.label).join(' · ')}
                      </span>
                    </span>
                  </button>

                  <div
                    className={'card-face card-back' + (showOptions ? ' is-open' : '')}
                    aria-hidden={!backVisible}
                    data-testid={showOptions ? 'card-options' : undefined}
                  >
                    {showOptions ? (
                      <div className="card-open-inner">
                        <h2 className="card-open-title">{card.label}</h2>
                        <div className="card-options" role="group" aria-label={card.label}>
                          {card.options.map((o) => (
                            <button
                              key={o.label}
                              type="button"
                              className="card-option"
                              aria-pressed={option === o.label}
                              tabIndex={backVisible ? 0 : -1}
                              onClick={() => setOption(o.label)}
                              data-testid="card-option"
                            >
                              {o.label}
                            </button>
                          ))}
                        </div>
                        <p className="card-option-note" role="status" data-testid="card-option-note">
                          {!chosen ? 'Choose an option.' : chosen.tba ? 'TBA' : chosen.note + (chosen.ready ? '' : ' Not built yet.')}
                        </p>
                        <div className="card-open-actions">
                          <button
                            ref={(el) => {
                              backBtnRefs.current[i] = el
                            }}
                            type="button"
                            className="studio-btn studio-btn-secondary card-open-back"
                            tabIndex={backVisible ? 0 : -1}
                            onClick={closeCard}
                            data-testid="card-back"
                          >
                            Back
                          </button>
                          {chosen?.ready && (
                            <button
                              type="button"
                              className="studio-btn studio-btn-primary card-open-back"
                              tabIndex={backVisible ? 0 : -1}
                              onClick={() => onChoose(chosen.label, card.id)}
                              data-testid="card-continue"
                            >
                              Continue
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <>
                        <span className="card-back-pattern" aria-hidden="true" />
                        <span className="card-back-mark" aria-hidden="true">
                          <StudioMarkSvg />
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
