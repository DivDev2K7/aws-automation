import { shrinkPicture, tileFiles, toText } from '../blog/picture'
import { FONTS, H, W, newDesign, tidyDesign } from './design'

const LINE = 1.15
const fontOf = (t) => `${t.bold ? 'bold ' : ''}${t.size}px ${FONTS[t.font].css}`
const ruler = document.createElement('canvas').getContext('2d')

export function textBox(t) {
  ruler.font = fontOf(t)
  const lines = t.text.split('\n')
  const width = Math.max(t.size / 2, ...lines.map((l) => ruler.measureText(l).width))
  const height = lines.length * t.size * LINE
  return { x: t.x - width / 2, y: t.y - height / 2, width, height }
}
export function photoBox(photo, image) {
  const height = (photo.width * image.height) / image.width
  return { x: photo.x - photo.width / 2, y: photo.y - height / 2, width: photo.width, height }
}

// Paints a tile on a 1280 by 800 canvas. The editor, the previews and the saved picture all use this.
export function paint(canvas, { design, image }) {
  const pen = canvas.getContext('2d')
  pen.fillStyle = design.background
  pen.fillRect(0, 0, W, H)
  pen.imageSmoothingQuality = 'high'
  if (design.photo && image) {
    const b = photoBox(design.photo, image)
    pen.drawImage(image, b.x, b.y, b.width, b.height)
  }
  pen.lineCap = pen.lineJoin = 'round'
  for (const { color, width, points } of design.strokes) {
    pen.strokeStyle = color
    pen.lineWidth = width
    pen.beginPath()
    pen.moveTo(...points[0])
    // A single tap makes a dot.
    for (const p of points.length > 1 ? points.slice(1) : points) pen.lineTo(...p)
    pen.stroke()
  }
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  for (const t of design.texts) {
    pen.font = fontOf(t)
    pen.fillStyle = t.color
    const lines = t.text.split('\n')
    lines.forEach((l, i) => pen.fillText(l, t.x, t.y + (i - (lines.length - 1) / 2) * t.size * LINE))
  }
}

// A "piece" is a tile being made: { design, image, source }. `source` is the photo's file, kept to edit the tile again.
export const blankPiece = () => ({ design: newDesign(null), image: null, source: null })
export async function pieceFrom(file) {
  const { image, source } = await shrinkPicture(file)
  return { design: newDesign(image), image, source }
}
export async function pieceFiles(piece) {
  const design = tidyDesign({ ...piece.design, photo: piece.image && piece.design.photo })
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  paint(canvas, { design, image: piece.image })
  return { ...(await tileFiles(canvas)), design, source: design.photo ? await toText(piece.source) : undefined }
}
// Opens a tile that is already on the wall. One made before this editor, or built in, opens as a photo.
export async function pieceOnWall(id, kind) {
  const load = async (part) => {
    const reply = await fetch(`/api/gallery/${id}-${part}`).catch(() => null)
    if (!reply?.ok) throw new Error('Could not open this tile. Check your connection and try again.')
    return reply
  }
  const saved = kind === 'original' ? null : (await (await load('design')).json()).design
  if (saved && !saved.photo) return { design: tidyDesign(saved), image: null, source: null }
  const source = await (await load(saved ? 'source' : 'full')).blob()
  const image = await createImageBitmap(source)
  return { design: saved ? tidyDesign(saved) : newDesign(image), image, source }
}
