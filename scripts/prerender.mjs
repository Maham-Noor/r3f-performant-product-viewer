// Puts the finished page inside dist/index.html, as the last step of the build.
// The photo, name, price and specs then show before any JavaScript has loaded,
// and stay readable if it never does.
import { readFile, rm, writeFile } from 'node:fs/promises'
import { build } from 'vite'

const outDir = 'node_modules/.tmp/ssr'
await build({
  logLevel: 'error',
  build: { ssr: 'src/entry-server.tsx', outDir, emptyOutDir: true, manifest: false, copyPublicDir: false },
})
const { render } = await import(`../${outDir}/entry-server.js`)

const file = 'dist/index.html'
const html = await readFile(file, 'utf8')
if (!html.includes('<!--app-->')) throw new Error('dist/index.html has no place for the page.')
await writeFile(file, html.replace('<!--app-->', () => render()))
await rm(outDir, { recursive: true, force: true })
console.log('Prerendered dist/index.html')
