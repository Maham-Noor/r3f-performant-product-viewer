// Fails when a file outgrows its budget: npm run check:bundle (after a build)
import { readFile, readdir } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'

const manifest = JSON.parse(await readFile('dist/.vite/manifest.json', 'utf8'))
const size = async (file) => gzipSync(await readFile(`dist/${file}`)).length / 1000
const entry = Object.values(manifest).find(({ isEntry }) => isEntry)
const chunk = (name) => Object.values(manifest).find(({ file }) => file.includes(`/${name}-`))

/** Everything the browser fetches before the page is interactive. */
const initial = [entry.file, ...(entry.imports ?? []).map((key) => manifest[key].file)]
const initialCode = await Promise.all(initial.map((file) => readFile(`dist/${file}`, 'utf8')))
if (initialCode.some((code) => code.includes('WebGLRenderer'))) {
  throw new Error('three.js ended up in the initial bundle. Import it only from ViewerCanvas or StoryCanvas.')
}

const sum = async (files) => (await Promise.all(files.map(size))).reduce((a, b) => a + b, 0)
const glb = async (name) => (await readFile(`dist/models/${name}`)).length / 1000
const photos = await readdir('dist/images', { recursive: true })
const photo = (await readFile('dist/images/braise/ruby-front-1200.avif')).length / 1000
/** A lazy file and everything it needs that isn't loaded yet. */
const withImports = (name) => {
  const seen = new Set()
  const visit = (item) => {
    if (seen.has(item.file) || initial.includes(item.file)) return
    seen.add(item.file)
    item.imports?.forEach((key) => visit(manifest[key]))
  }
  visit(chunk(name))
  return [...seen]
}

const rows = [
  ['Initial JavaScript (gzip)', await sum(initial), 100],
  ['CSS (gzip)', await sum(entry.css), 8],
  ['3D code, lazy (gzip)', await sum([...new Set([...withImports('StoryCanvas'), ...withImports('ViewerCanvas')])]), 320],
  ['Device check, lazy (gzip)', await size(chunk('detect-gpu.esm').file), 5],
  ['Animations, lazy (gzip)', await size(chunk('motionFeatures').file), 35],
  ['Opening photo, 1200 px AVIF', photo, 70],
  ['Ring model', await glb('braise.glb'), 250],
  ['Necklace model', await glb('seve.glb'), 250],
  ['Bracelet model', await glb('onde.glb'), 400],
  ['Studio light', (await readFile('dist/studio.webp')).length / 1000, 60],
]
console.table(
  rows.map(([what, actual, budget]) => ({
    what,
    'kB now': Number(actual.toFixed(1)),
    'kB budget': budget,
    ok: actual <= budget,
  })),
)
console.log(`${photos.filter((file) => /\.(avif|webp)$/.test(file)).length} photos. No three.js in the initial bundle.`)
if (rows.some(([, actual, budget]) => actual > budget)) process.exit(1)
