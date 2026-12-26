// What a tile is made of, in the order it is painted: background, photo, drawing, text. Positions are in tile pixels
// (1280 by 800). The editor and the server both use this file.
export const W = 1280
export const H = 800
export const FONTS = {
  sans: { name: 'Sans', css: 'Arial, Helvetica, sans-serif' },
  serif: { name: 'Serif', css: 'Georgia, "Times New Roman", serif' },
  mono: { name: 'Mono', css: 'Consolas, Menlo, monospace' },
  poster: { name: 'Poster', css: 'Impact, "Arial Narrow Bold", "Arial Black", sans-serif' },
}
export const LIMITS = { texts: 30, text: 300, strokes: 500, points: 20000, size: [16, 400], brush: [2, 120], photo: [60, 12800] }

const num = (value, [low, high], otherwise) => (Number.isFinite(value) ? Math.round(Math.min(high, Math.max(low, value)) * 10) / 10 : otherwise)
const colour = (value, otherwise) => (/^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : otherwise)
const list = (value) => (Array.isArray(value) ? value : [])
const FAR = [-W * 10, W * 10]

export function tidyDesign(d) {
  let points = 0
  return {
    background: colour(d?.background, '#111316'),
    photo: d?.photo ? { x: num(d.photo.x, FAR, W / 2), y: num(d.photo.y, FAR, H / 2), width: num(d.photo.width, LIMITS.photo, W) } : null,
    strokes: list(d?.strokes).slice(0, LIMITS.strokes).flatMap((s) => {
      const path = list(s?.points).filter((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)).map((p) => p.map((n) => Math.round(num(n, FAR, 0))))
      points += path.length
      return path.length && points <= LIMITS.points ? [{ color: colour(s.color, '#ffffff'), width: num(s.width, LIMITS.brush, 12), points: path }] : []
    }),
    texts: list(d?.texts).slice(0, LIMITS.texts).flatMap((t, i) => {
      const text = String(t?.text ?? '').replace(/\r\n?/g, '\n').slice(0, LIMITS.text)
      if (!text.trim()) return []
      return [{ id: i + 1, text, x: num(t.x, [0, W], W / 2), y: num(t.y, [0, H], H / 2), size: num(t.size, LIMITS.size, 96), color: colour(t.color, '#ffffff'), font: Object.hasOwn(FONTS, t.font) ? t.font : 'sans', bold: Boolean(t.bold) }]
    }),
  }
}

// Photo placements: covering the whole tile, or showing the whole photo.
export const fill = (image) => ({ x: W / 2, y: H / 2, width: Math.max(W, (H * image.width) / image.height) })
export const fit = (image) => ({ x: W / 2, y: H / 2, width: Math.min(W, (H * image.width) / image.height) })
export const newDesign = (image) => ({ ...tidyDesign({}), photo: image ? fill(image) : null })
