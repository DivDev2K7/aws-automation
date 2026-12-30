import { api } from '../api'

const UNREADABLE = 'This picture could not be read. Try a JPG or PNG.'
const unreadable = () => Object.assign(new Error(UNREADABLE), { unreadable: true })
export async function openPicture(file) {
  try {
    return await createImageBitmap(file)
  } catch {
    throw unreadable()
  }
}

// Redraws part of a photo (`from`) at a new size, so a 10 MB phone photo becomes a small file before it is sent.
async function encode(image, from, width, height, quality) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const pen = canvas.getContext('2d')
  const draw = (type) => new Promise((done) => canvas.toBlob(done, type, quality))
  pen.imageSmoothingQuality = 'high'
  pen.drawImage(image, from.x, from.y, from.width, from.height, 0, 0, width, height)
  let blob = await draw('image/webp')
  // Safari cannot make WebP. JPEG has no transparency, so it goes on white.
  if (blob?.type !== 'image/webp') {
    pen.globalCompositeOperation = 'destination-over'
    pen.fillStyle = '#fff'
    pen.fillRect(0, 0, width, height)
    blob = await draw('image/jpeg')
  }
  return blob
}
export const toText = (blob) =>
  new Promise((done, fail) => {
    const reader = new FileReader()
    reader.onload = () => done(reader.result.split(',')[1])
    reader.onerror = fail
    reader.readAsDataURL(blob)
  })
async function pair(full, small) {
  if (!full || small?.type !== full.type) throw unreadable()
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

// A photo no longer than 1600 pixels, ready to edit and to keep: { image, source }.
export async function shrinkPicture(file) {
  const big = await openPicture(file)
  const scale = Math.min(1, 1600 / Math.max(big.width, big.height))
  const [width, height] = [big.width, big.height].map((n) => Math.max(1, Math.round(n * scale)))
  const source = await encode(big, { x: 0, y: 0, width: big.width, height: big.height }, width, height, 0.86)
  big.close()
  return { source, image: await openPicture(source) }
}
// A finished tile in the same sizes as the website's own gallery photos.
export async function tileFiles(canvas) {
  const whole = { x: 0, y: 0, width: canvas.width, height: canvas.height }
  return pair(await encode(canvas, whole, 1280, 800, 0.86), await encode(canvas, whole, 384, 240, 0.82))
}
