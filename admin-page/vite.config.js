import { defineConfig } from 'vite'

export default defineConfig({
  // Both projects share the settings file in the repository root.
  envDir: '..',
  esbuild: { jsx: 'automatic' },
  // The demo database changes while the page is open; that must not disturb the dev server.
  server: { watch: { ignored: ['**/.demo-db/**'] } },
  build: { rollupOptions: { input: 'studio-k7m4p9x2q8.html' } },
})
