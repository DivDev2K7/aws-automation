import { api } from '../api'

// Shrinks a photo in the browser, so a 10 MB phone photo becomes a small file before it is sent.
async function shrink(image, longest, quality) {
  const scale = Math.min(1, longest / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const pen = canvas.getContext('2d')
  const draw = (type) => new Promise((done) => canvas.toBlob(done, type, quality))
  pen.drawImage(image, 0, 0, canvas.width, canvas.height)
  let blob = await draw('image/webp')
  // Safari cannot make WebP. JPEG has no transparency, so it goes on white.
  if (blob?.type !== 'image/webp') {
    pen.globalCompositeOperation = 'destination-over'
    pen.fillStyle = '#fff'
    pen.fillRect(0, 0, canvas.width, canvas.height)
    blob = await draw('image/jpeg')
  }
  return { blob, width: canvas.width, height: canvas.height }
}
const toText = (blob) =>
  new Promise((done, fail) => {
    const reader = new FileReader()
    reader.onload = () => done(reader.result.split(',')[1])
    reader.onerror = fail
    reader.readAsDataURL(blob)
  })

// Returns the id the blog uses for this picture.
export async function uploadPicture(file) {
  let image
  try {
    image = await createImageBitmap(file)
  } catch {
    throw new Error('This picture could not be read. Try a JPG or PNG.')
  }
  const full = await shrink(image, 1600, 0.82)
  const small = await shrink(image, 560, 0.78)
  image.close()
  if (small.blob.type !== full.blob.type) throw new Error('This picture could not be read. Try a JPG or PNG.')
  const { id } = await api('POST', '/media', { data: await toText(full.blob), small: await toText(small.blob), width: full.width, height: full.height })
  return id
}
export const pictureUrl = (id) => `/api/media/${id}`
