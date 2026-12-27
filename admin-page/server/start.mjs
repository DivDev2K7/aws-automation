// Builds the API from the private settings in .env.local, or from a practice database for `npm run demo`.
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { createApi } from './api.mjs'

const NEEDED = ['MEMBERS_DATABASE_URL', 'STUDIO_DATABASE_URL', 'GOOGLE_CLIENT_ID', 'SESSION_SECRET']

async function start(env) {
  // Practice mode ignores every real setting, so its open login can never reach the real databases.
  if (process.env.STUDIO_PRACTICE === '1') {
    const { createPracticeDb, PRACTICE_LOGINS } = await import('./practice.mjs')
    const db = await createPracticeDb(fileURLToPath(new URL('../.demo-db', import.meta.url)))
    const api = createApi({ members: db, studio: db, secret: randomBytes(32).toString('hex'), practiceLogins: PRACTICE_LOGINS })
    return { middleware: api.middleware, close: () => db.close() }
  }

  const missing = NEEDED.filter((name) => !env[name]?.trim())
  if (missing.length) {
    console.warn(`[studio] Not set up yet. Missing in .env.local: ${missing.join(', ')}`)
    return {
      middleware: (req, res) => {
        res.statusCode = 503
        res.setHeader('content-type', 'application/json')
        res.end(JSON.stringify({ error: `The Studio is not set up yet. Missing in .env.local: ${missing.join(', ')}` }))
      },
      close() {},
    }
  }

  const [{ default: pg }, { OAuth2Client }] = await Promise.all([import('pg'), import('google-auth-library')])
  const pools = [env.MEMBERS_DATABASE_URL, env.STUDIO_DATABASE_URL].map((url) => {
    const pool = new pg.Pool({ connectionString: url.trim(), max: 4, connectionTimeoutMillis: 15_000 })
    pool.on('error', (e) => console.error('[studio] Database connection closed:', e.message))
    return pool
  })
  const googleClientId = env.GOOGLE_CLIENT_ID.trim()
  const google = new OAuth2Client(googleClientId)
  const { middleware } = createApi({
    members: pools[0],
    studio: pools[1],
    googleClientId,
    secret: env.SESSION_SECRET.trim(),
    secure: env.STUDIO_HTTPS === '1',
    async verifyGoogle(credential) {
      const ticket = await google.verifyIdToken({ idToken: String(credential ?? ''), audience: googleClientId })
      const { email, email_verified: verified } = ticket.getPayload()
      if (!email || !verified) throw new Error('This Google account has no confirmed email.')
      return { email }
    },
  })
  return { middleware, close: () => Promise.all(pools.map((p) => p.end())) }
}

// Lets the Vite server answer /api and the public /…-live addresses itself, so there is one program and one address.
export function studioServer(env) {
  const attach = async (server) => {
    const api = await start(env)
    server.middlewares.use((req, res, next) => (/^\/(api|journal-live|gallery-live|events-live|traffic-live)\//.test(req.url) ? api.middleware(req, res) : next()))
    server.httpServer?.on('close', () => api.close())
  }
  return { name: 'studio-server', configureServer: attach, configurePreviewServer: attach }
}
