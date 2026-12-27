// Private page/visit counter: sends aggregate counts only, never during the intro or when DNT/GPC/webdriver is active.
const VISIT_KEY = 'aws_sbg_visit'
const SOURCE_KEY = 'aws_sbg_source'

function detectSource() {
  try {
    const saved = sessionStorage.getItem(SOURCE_KEY)
    if (saved) return saved
  } catch {}
  let source = 'direct'
  try {
    const ref = document.referrer
    if (ref) {
      const host = new URL(ref).hostname.toLowerCase()
      if (host === location.hostname.toLowerCase()) source = 'direct'
      else if (/google\./.test(host)) source = 'google'
      else if (host === 'instagram.com' || host.endsWith('.instagram.com')) source = 'instagram'
      else if (host === 'linkedin.com' || host.endsWith('.linkedin.com') || host === 'lnkd.in') source = 'linkedin'
      else if (host === 'github.com' || host.endsWith('.github.com')) source = 'github'
      else if (host === 'whatsapp.com' || host.endsWith('.whatsapp.com') || host === 'wa.me') source = 'whatsapp'
      else source = 'other'
    }
    sessionStorage.setItem(SOURCE_KEY, source)
  } catch {}
  return source
}

function sendHit(page) {
  try {
    if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true || navigator.webdriver) return
    let visit = true
    try {
      visit = !sessionStorage.getItem(VISIT_KEY)
      if (visit) sessionStorage.setItem(VISIT_KEY, '1')
    } catch {}
    const device = matchMedia('(max-width: 767px)').matches ? 'phone' : 'desktop'
    const payload = JSON.stringify({ page, source: detectSource(), device, visit })
    const sent = navigator.sendBeacon?.('/traffic-live/hit', new Blob([payload], { type: 'application/json' }))
    if (!sent) fetch('/traffic-live/hit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: payload, keepalive: true }).catch(() => {})
  } catch {}
}

export function trackPage(page) {
  if (typeof window === 'undefined') return
  if (document.readyState === 'complete') {
    setTimeout(() => sendHit(page), 0)
  } else {
    window.addEventListener('load', () => setTimeout(() => sendHit(page), 0), { once: true })
  }
}
