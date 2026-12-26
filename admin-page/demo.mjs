// `npm run demo`: the admin page with a local practice database and practice logins instead of Google.
// Data is kept in .demo-db/ (delete that folder to start again). The real databases are never used.
import { createServer } from 'vite'

process.env.STUDIO_PRACTICE = '1'
const server = await createServer({ root: import.meta.dirname, server: { host: '127.0.0.1', port: 4209, strictPort: true } })
await server.listen()
server.printUrls()
