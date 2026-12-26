import { api } from '../api'

const UNREADABLE = 'This picture could not be read. Try a JPG or PNG.'
export async function openPicture(file) {
  try {
    return await createImageBitmap(file)
  } catch {
    throw new Error(UNREADABLE)
  }
}

// Redraws part of a photo (`from`) at a new size, so a 10 MB phone photo becomes a small file before it is sent.
async function encode(image, from, width, height, quality, solid) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const pen = canvas.getContext('2d')
  const draw = (type) => new Promise((done) => canvas.toBlob(done, type, quality))
  const onWhite = () => {
    pen.globalCompositeOperation = 'destination-over'
    pen.fillStyle = '#fff'
    pen.fillRect(0, 0, width, height)
  }
  pen.imageSmoothingQuality = 'high'
  pen.drawImage(image, from.x, from.y, from.width, from.height, 0, 0, width, height)
  if (solid) onWhite()
  let blob = await draw('image/webp')
  // Safari cannot make WebP. JPEG has no transparency, so it goes on white.
  if (blob?.type !== 'image/webp') {
    onWhite()
    blob = await draw('image/jpeg')
  }
  return blob
}
const toText = (blob) =>
  new Promise((done, fail) => {
    const reader = new FileReader()
    reader.onload = () => done(reader.result.split(',')[1])
    reader.onerror = fail
    reader.readAsDataURL(blob)
  })
async function pair(full, small) {
  if (!full || small?.type !== full.type) throw new Error(UNREADABLE)
  return { data: await toText(full), small: await toText(small) }
}

// Returns the id the blog uses for this picture.
export async function uploadPicture(file) {
  const image = await openPicture(file)
  const whole = { x: 0, y: 0, width: image.width, height: image.height }
  const size = (longest) => {
    const scale = Math.min(1, longest / Math.max(image.width, image.height))
    return [image.width, image.height].map((n) => Math.max(1, Math.round(n * scale)))
  }
  const [width, height] = size(1600)
  const files = await pair(await encode(image, whole, width, height, 0.82), await encode(image, whole, ...size(560), 0.78))
  image.close()
  const { id } = await api('POST', '/media', { ...files, width, height })
  return id
}
export const pictureUrl = (id) => `/api/media/${id}`

// The part of a photo a wall tile shows. Tiles are 8 by 5; `at` (0 to 1) slides along whichever side is too long.
const TILE = 8 / 5
export function tilePart({ width, height }, at) {
  const wide = width / height > TILE
  const w = wide ? height * TILE : width
  const h = wide ? height : width / TILE
  return { x: (width - w) * at, y: (height - h) * at, width: w, height: h }
}
// The same sizes as the website's own gallery photos.
export async function tileFiles(image, at) {
  const part = tilePart(image, at)
  return pair(await encode(image, part, 1280, 800, 0.82, true), await encode(image, part, 384, 240, 0.8, true))
}
