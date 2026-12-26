import { defineConfig, loadEnv } from 'vite'
import { studioServer } from './server/start.mjs'

export default defineConfig(({ mode }) => ({
  // Both projects share the settings file in the repository root.
  envDir: '..',
  esbuild: { jsx: 'automatic' },
  // The private settings are read here for the server only; the browser gets just the VITE_ ones.
  plugins: [studioServer(loadEnv(mode, '..', ''))],
  // The demo database changes while the page is open; that must not disturb the dev server.
  server: { watch: { ignored: ['**/.demo-db/**'] } },
  build: { rollupOptions: { input: 'studio-k7m4p9x2q8.html' } },
}))
