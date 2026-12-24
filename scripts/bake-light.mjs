// Turns the studio panels into a ready-made reflection map: npm run bake:light
// Run it, then `npm run posters`, after changing StudioPanels.tsx or updating
// three.js, because three.js decides how the map is laid out.
import { chromium } from '@playwright/test'
import sharp from 'sharp'
import { createServer } from 'vite'

const server = await createServer({ server: { port: 5193 }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage()
page.on('pageerror', (error) => console.error(error.message))
await page.goto('http://localhost:5193/bake.html')
await page.waitForFunction(() => window.baked, null, { timeout: 15_000 })
const { width, height, pixels, brightest } = await page.evaluate(() => window.baked)
if (brightest > 4) throw new Error(`Light of ${brightest} is above LIGHT_RANGE and would be cut off.`)
// Lossless: compression marks would show up as smudges in the reflections.
const { size } = await sharp(Buffer.from(pixels), { raw: { width, height, channels: 3 } })
  .webp({ lossless: true, effort: 6 })
  .toFile('public/studio.webp')
console.log(`Saved public/studio.webp: ${width}x${height}, ${(size / 1000).toFixed(0)} kB, brightest ${brightest.toFixed(2)}`)
await browser.close()
await server.close()
process.exit(0)
