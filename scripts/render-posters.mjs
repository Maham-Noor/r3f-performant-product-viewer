// Photographs the 3D scene for the static images: npm run posters
// Uses the same model, camera and lights as the viewer, so a photo and the 3D
// view line up exactly. Run it again after changing any of them.
//   npm run posters -- --preview   quick contact sheet, nothing published
import { mkdir } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
import { createServer } from 'vite'

const preview = process.argv.includes('--preview')
const catalogue = {
  braise: { stones: ['ruby', 'morganite', 'sapphire'], ground: '#3d0a1d' },
  seve: { stones: ['emerald', 'aquamarine', 'ruby'], ground: '#053327' },
  onde: { stones: ['sapphire', 'amethyst', 'emerald'], ground: '#0c1a4d' },
}
const views = ['front', 'top', 'side', 'close']
const sizes = [640, 1200, 1800]
const outDir = 'public/images'
const scale = preview ? 0.4 : 1

const server = await createServer({ server: { port: 5190 }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'],
})
const context = await browser.newContext({
  viewport: { width: 900, height: 600 },
})

const rowsOf = Object.entries(catalogue).flatMap(([piece, { stones }]) => stones.map((variant) => ({ piece, variant })))
const jobs = rowsOf.flatMap(({ piece, variant }) => views.map((view) => ({ piece, variant, view })))
const shots = []

async function worker() {
  const page = await context.newPage()
  page.on('console', (message) => {
    if (message.type() === 'error') console.error(message.text())
  })
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { piece, variant, view } = job
    await page.goto(`http://localhost:5190/capture.html?piece=${piece}&variant=${variant}&view=${view}`)
    await page.waitForSelector('body[data-ready], body[data-error]', {
      state: 'attached',
      timeout: 20_000,
    })
    const error = await page.getAttribute('body', 'data-error')
    if (error) throw new Error(`${variant} ${view}: ${error}`)
    // A screenshot this large takes 9 s, copying the canvas takes one.
    const png = Buffer.from(
      await page.evaluate(([w, h]) => window.photograph(w, h), [1800 * scale, 1200 * scale]),
      'base64',
    )
    shots.push({ piece, variant, view, png })
    if (preview) continue
    await Promise.all(
      sizes.flatMap((width) => {
        const image = sharp(png).resize(width)
        const file = `${outDir}/${piece}/${variant}-${view}-${width}`
        return [
          image.clone().avif({ quality: 58, effort: 5 }).toFile(`${file}.avif`),
          image.clone().webp({ quality: 80, alphaQuality: 90 }).toFile(`${file}.webp`),
        ]
      }),
    )
  }
}

await Promise.all(Object.keys(catalogue).map((piece) => mkdir(`${outDir}/${piece}`, { recursive: true })))
await Promise.all([worker(), worker()])

if (preview) {
  const [width, height] = [1800 * scale, 1200 * scale]
  await sharp({
    create: { width: width * views.length, height: height * rowsOf.length, channels: 3, background: '#000' },
  })
    .composite(
      await Promise.all(
        shots.map(async ({ piece, variant, view, png }) => ({
          input: await sharp(png).flatten({ background: catalogue[piece].ground }).toBuffer(),
          left: views.indexOf(view) * width,
          top: rowsOf.findIndex((row) => row.piece === piece && row.variant === variant) * height,
        })),
      ),
    )
    .png()
    .toBuffer()
    .then((sheet) => sharp(sheet).resize(1800).jpeg({ quality: 85 }).toFile('models-src/contact-sheet.jpg'))
  console.log('Saved models-src/contact-sheet.jpg')
} else {
  console.log(`Saved ${shots.length * sizes.length * 2} images to ${outDir}`)
}

await browser.close()
await server.close()
