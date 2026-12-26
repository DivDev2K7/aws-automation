// Uploaded pictures: a full size and a small one, already shrunk by the browser.
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

// Looks at the file itself, not at what it claims to be.
export const kind = (b) =>
  b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' ? 'image/webp'
    : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'image/jpeg' : null

// Returns [type, full, small], the last two as base64 for the database, or null when it is not a real picture.
export function readPicture(body) {
  const files = [body?.data, body?.small].map((d) => Buffer.from(String(d ?? ''), 'base64'))
  const type = kind(files[0])
  return type && kind(files[1]) === type ? [type, ...files.map((b) => b.toString('base64'))] : null
}

// `table` and `column` are names from our own code, never from a request.
export async function sendPicture(studio, table, id, column) {
  if (!UUID.test(id)) return null
  const { rows } = await studio.query(`select encode(${column}, 'base64') as data from ${table} where id = $1 and ${column} is not null`, [id])
  if (!rows[0]) return null
  const bytes = Buffer.from(rows[0].data, 'base64')
  return { status: 200, type: kind(bytes) ?? 'application/octet-stream', bytes, keep: 31536000 }
}
