// `npm run demo`: the admin page with a local database instead of Supabase. Any email and password logs in;
// student@example.com is refused, as a non-admin would be. Data is kept in .demo-db/ (delete it to start again).
import http from 'node:http'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createFakeSupabase } from './tests/fake-supabase.mjs'

const root = new URL('.', import.meta.url)
const supabase = await createFakeSupabase(fileURLToPath(new URL('.demo-db', root)))
const PAGES = ['http://127.0.0.1:4209', 'http://localhost:4209']

http
  .createServer(async (req, res) => {
    if (PAGES.includes(req.headers.origin)) res.setHeader('access-control-allow-origin', req.headers.origin)
    res.setHeader('access-control-allow-headers', req.headers['access-control-request-headers'] ?? '*')
    res.setHeader('access-control-allow-methods', 'GET, POST, PATCH, DELETE')
    res.setHeader('content-type', 'application/json')
    if (req.method === 'OPTIONS') return res.end()
    try {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const reply = await supabase.handle({ method: req.method, url: req.url, headers: req.headers, body: Buffer.concat(chunks).toString() })
      res.statusCode = reply.status
      return res.end(JSON.stringify(reply.body))
    } catch (e) {
      console.error(e)
      res.statusCode = 500
      return res.end(JSON.stringify({ message: 'Demo server error' }))
    }
  })
  .listen(4999, '127.0.0.1')

const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '4209', '--strictPort'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, VITE_SUPABASE_URL: 'http://127.0.0.1:4999', VITE_SUPABASE_PUBLISHABLE_KEY: 'demo' },
})
vite.on('exit', (code) => process.exit(code ?? 0))
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { vite.kill(); process.exit() })
