import { defineConfig } from 'vite'

export default defineConfig({
  // Both projects share the settings file in the repository root.
  envDir: '..',
  esbuild: { jsx: 'automatic' },
  build: { rollupOptions: { input: 'studio-k7m4p9x2q8.html' } },
})
