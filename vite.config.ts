import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: { port: 5180 },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    // Two copies of three.js in one page break instanceof checks inside R3F.
    dedupe: ['three', 'react', 'react-dom'],
  },
  build: {
    // The 3D chunk is over Vite's default 500 kB warning on purpose: it is
    // lazy-loaded. `npm run check:bundle` enforces the real budget instead.
    chunkSizeWarningLimit: 1200,
    // Lets check:bundle and the audits tell which file belongs to what.
    manifest: true,
  },
  test: {
    environment: 'jsdom',
    pool: 'vmThreads',
    setupFiles: './src/test/setup.ts',
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'],
  },
})
