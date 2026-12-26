export const DEFAULT_BG = '#0b0c0e'
const STORAGE_KEY = 'aws_sbg_bg_color'
const HEX_COLOR_RE = /^#[0-9a-f]{6}$/
const PREVIEW_HEX_RE = /^[0-9a-f]{6}$/
const TIMEOUT_MS = 2500

let currentBg = DEFAULT_BG
let originalThemeColor = null
const listeners = new Set()

export function isValidHexColor(value) {
  return typeof value === 'string' && HEX_COLOR_RE.test(value.trim().toLowerCase())
}

function normalizeHexColor(value) {
  if (typeof value !== 'string') return null
  const normalized = value.trim().toLowerCase()
  return HEX_COLOR_RE.test(normalized) ? normalized : null
}

function readPreviewBg() {
  try {
    const raw = new URLSearchParams(window.location.search).get('preview-bg')
    if (typeof raw !== 'string') return null
    const trimmed = raw.trim().toLowerCase()
    return PREVIEW_HEX_RE.test(trimmed) ? `#${trimmed}` : null
  } catch {
    return null
  }
}

function ensurePreviewBanner() {
  try {
    if (document.querySelector('[data-preview-bg-banner]')) return
    const mount = () => {
      if (document.querySelector('[data-preview-bg-banner]') || !document.body) return
      const banner = document.createElement('div')
      banner.setAttribute('data-preview-bg-banner', 'true')
      banner.setAttribute('role', 'status')
      banner.setAttribute('aria-live', 'polite')
      banner.textContent = 'Preview only. Not published.'
      Object.assign(banner.style, {
        position: 'fixed',
        bottom: '14px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: '9999',
        pointerEvents: 'none',
        padding: '5px 12px',
        borderRadius: '999px',
        background: 'rgba(11, 12, 14, 0.82)',
        border: '1px solid rgba(255, 153, 0, 0.45)',
        color: '#e8e5df',
        font: '11px/1.3 Consolas, monospace',
        letterSpacing: '0.08em',
        whiteSpace: 'nowrap',
      })
      document.body.appendChild(banner)
    }
    if (document.body) mount()
    else document.addEventListener('DOMContentLoaded', mount, { once: true })
  } catch {
    // Ignore DOM errors in non-browser environments.
  }
}

function readStoredBg() {
  try {
    return normalizeHexColor(window.localStorage.getItem(STORAGE_KEY))
  } catch {
    return null
  }
}

function writeStoredBg(color) {
  try {
    window.localStorage.setItem(STORAGE_KEY, color)
  } catch {
    // Ignore storage errors (private mode, disabled storage, quota).
  }
}

function updateThemeColorMeta(valid) {
  try {
    const meta = document.querySelector('meta[name="theme-color"]')
    if (!meta) return
    if (originalThemeColor === null) {
      originalThemeColor = meta.getAttribute('content') || DEFAULT_BG
    }
    meta.setAttribute('content', valid === DEFAULT_BG ? originalThemeColor : valid)
  } catch {
    // Ignore DOM errors.
  }
}

export function getActiveBackgroundColor() {
  return currentBg
}

export function subscribeBackgroundColor(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function applyBackgroundColor(color) {
  const valid = normalizeHexColor(color) ?? DEFAULT_BG
  const root = document.documentElement
  root.style.setProperty('--site-bg', valid)
  if (valid === DEFAULT_BG) {
    root.style.removeProperty('--custom-bg')
    root.style.removeProperty('--hero-bg')
    root.style.removeProperty('--events-bg')
    root.style.removeProperty('--community-bg')
  } else {
    root.style.setProperty('--custom-bg', valid)
    root.style.setProperty(
      '--hero-bg',
      `radial-gradient(ellipse at 50% 47%, rgba(255, 244, 230, 0.06) 0%, rgba(255, 255, 255, 0.025) 37%, transparent 74%), ${valid}`
    )
    root.style.setProperty(
      '--events-bg',
      `radial-gradient(ellipse at 71% 51%, rgba(255, 244, 230, 0.06) 0%, rgba(255, 255, 255, 0.025) 44%, transparent 78%), ${valid}`
    )
    root.style.setProperty('--community-bg', valid)
  }
  updateThemeColorMeta(valid)
  if (currentBg !== valid) {
    currentBg = valid
    listeners.forEach((fn) => fn(valid))
  }
  return valid
}

export function getInitialBackgroundColor() {
  const preview = readPreviewBg()
  if (preview) {
    ensurePreviewBanner()
    return applyBackgroundColor(preview)
  }
  const stored = readStoredBg()
  return applyBackgroundColor(stored ?? DEFAULT_BG)
}

export async function fetchSiteBackgroundColor() {
  const preview = readPreviewBg()
  if (preview) {
    ensurePreviewBanner()
    return applyBackgroundColor(preview)
  }

  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!url || !key) {
    return applyBackgroundColor(DEFAULT_BG)
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)

  try {
    const endpoint = `${url.replace(/\/+$/, '')}/rest/v1/site_settings?select=background_color&id=eq.true&limit=1`
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      signal: controller.signal,
    })

    if (!response.ok) {
      return applyBackgroundColor(readStoredBg() ?? DEFAULT_BG)
    }

    const rows = await response.json()
    const color = normalizeHexColor(rows?.[0]?.background_color)
    if (!color) {
      return applyBackgroundColor(readStoredBg() ?? DEFAULT_BG)
    }

    writeStoredBg(color)
    return applyBackgroundColor(color)
  } catch {
    return applyBackgroundColor(readStoredBg() ?? DEFAULT_BG)
  } finally {
    clearTimeout(timer)
  }
}
