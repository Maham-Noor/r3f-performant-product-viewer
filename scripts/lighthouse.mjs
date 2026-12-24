// Measures the built site with Lighthouse: npm run lighthouse (after a build)
// RUNS=3 takes the middle of three. Pass an address to measure a live site.
// One run at a time, because two at once would slow each other down.
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { preview } from 'vite'

const RUNS = Number(process.env.RUNS ?? 1)
const pages = { photos: '/?viewer=photos', '3D': '/?viewer=3d' }
const devices = (process.env.DEVICES ?? 'mobile,desktop').split(',')
const outDir = 'test-results/lighthouse'
mkdirSync(outDir, { recursive: true })

const live = process.argv[2]
const server = live ? null : await preview({ preview: { port: 4190, strictPort: true } })
const base = live?.replace(/\/$/, '') ?? 'http://localhost:4190'

function measure(name, path, device, run) {
  const file = `${outDir}/${name}-${device}-${run}.json`
  const args = [
    'node_modules/lighthouse/cli/index.js',
    `${base}${path}`,
    '--quiet',
    '--output=json',
    `--output-path=${file}`,
    '--chrome-flags=--headless=new --enable-gpu --ignore-gpu-blocklist',
    ...(device === 'desktop' ? ['--preset=desktop'] : []),
  ]
  // Not spawnSync: the preview server runs in this process and must keep going.
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { stdio: 'ignore' })
    child.on('close', () => resolve(JSON.parse(readFileSync(file, 'utf8'))))
  })
}

const median = (values) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)]
const rows = []
for (const device of devices) {
  for (const [name, path] of Object.entries(pages)) {
    const reports = []
    for (let run = 1; run <= RUNS; run += 1) reports.push(await measure(name, path, device, run))
    const score = (id) => Math.round(median(reports.map((r) => r.categories[id].score)) * 100)
    const audit = (id) => median(reports.map((r) => r.audits[id].numericValue))
    rows.push({
      page: `${device}, ${name}`,
      performance: score('performance'),
      accessibility: score('accessibility'),
      'best practices': score('best-practices'),
      seo: score('seo'),
      'FCP (s)': (audit('first-contentful-paint') / 1000).toFixed(2),
      'LCP (s)': (audit('largest-contentful-paint') / 1000).toFixed(2),
      'TBT (ms)': Math.round(audit('total-blocking-time')),
      CLS: audit('cumulative-layout-shift').toFixed(4),
      'transfer (kB)': Math.round(audit('total-byte-weight') / 1000),
      '3D loaded': reports.some((r) =>
        r.audits['network-requests'].details.items.some(({ url }) => url.endsWith('.glb')),
      ),
    })
  }
}
console.table(rows)
await server?.close()
process.exit(0)
