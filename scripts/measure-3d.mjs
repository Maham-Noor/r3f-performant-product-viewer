// Reads frame rate, draw calls and memory from the running scenes: npm run measure:3d
// Uses the development server, because only that build exposes the renderer.
import { chromium, devices } from '@playwright/test'
import { createServer } from 'vite'

const server = await createServer({ server: { port: 5192 }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--ignore-gpu-blocklist'],
})
const profiles = {
  'desktop 1440x860': { viewport: { width: 1440, height: 860 } },
  'phone size (Pixel 7)': devices['Pixel 7'],
}

/** Runs in the page. Times only the screen updates in which the scene really drew. */
const record = async ({ scene, seconds, from, to }) => {
  const { gl, viewport } = window.__r3f[scene]()
  const scenes = [...document.querySelectorAll('[data-scene]')]
  const place = (t) => {
    const i = Math.min(Math.floor(t), scenes.length - 1)
    const box = scenes[i].getBoundingClientRect()
    return window.scrollY + box.top + (t - i) * box.height
  }
  document.documentElement.style.scrollBehavior = 'auto'
  const [start, end] = scene === 'story' ? [place(from), place(to)] : [0, 0]
  const times = []
  let calls = 0
  let triangles = 0
  let last = gl.info.render.frame
  const began = performance.now()
  for (let now = began; now < began + seconds * 1000; ) {
    if (scene === 'story') window.scrollTo(0, start + ((end - start) * (now - began)) / (seconds * 1000))
    now = await new Promise(requestAnimationFrame)
    if (gl.info.render.frame !== last) times.push(now)
    last = gl.info.render.frame
    calls = Math.max(calls, gl.info.render.calls)
    triangles = Math.max(triangles, gl.info.render.triangles)
  }
  const gaps = times.slice(1).map((time, i) => time - times[i]).sort((a, b) => a - b)
  return {
    fps: Math.round((1000 * gaps.length) / (times.at(-1) - times[0])),
    'slowest 5% (ms)': Math.round(gaps[Math.floor(gaps.length * 0.95)]),
    'draw calls': calls,
    triangles,
    geometries: gl.info.memory.geometries,
    textures: gl.info.memory.textures,
    programs: gl.info.programs.length,
    'sharpness (dpr)': `${viewport.dpr.toFixed(2)} to ${window.__r3f[scene]().viewport.dpr.toFixed(2)}`,
  }
}
const idleFrames = async (scene) => {
  const { gl } = window.__r3f[scene]()
  const before = gl.info.render.frame
  await new Promise((resolve) => setTimeout(resolve, 2000))
  return gl.info.render.frame - before
}

const rows = []
// One at a time, because they share the graphics card: PROFILE=phone npm run measure:3d
for (const [name, options] of Object.entries(profiles)) {
  if (!name.startsWith(process.env.PROFILE ?? '')) continue
  const context = await browser.newContext(options)
  const page = await context.newPage()
  await page.goto('http://localhost:5192/?viewer=3d')
  await page.waitForSelector('[data-story="3d"]', { timeout: 30_000 })
  // The other two pieces load after the first one is on screen.
  await page.waitForTimeout(3500)
  const gpu = await page.evaluate(() => {
    const gl = window.__r3f.story().gl.getContext()
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  })
  console.log(`${name}, ${gpu}`)
  for (const [part, from, to, seconds] of [
    ['ring', 0, 2.4, 4],
    ['dive into ruby', 2.4, 3.1, 4],
    ['necklace, dive', 3.1, 5, 4],
    ['bracelet, portrait', 5, 7.2, 4],
  ]) {
    const result = await page.evaluate(record, { scene: 'story', seconds, from, to })
    rows.push({ profile: name, part, ...result })
  }
  // The jewels sway for 7 s after the last move and must then rest.
  await page.waitForTimeout(8000)
  const rest = await page.evaluate(idleFrames, 'story')

  await page.locator('#vitrine').scrollIntoViewIfNeeded()
  await page.waitForSelector('[data-mode="3d"]', { timeout: 30_000 })
  // The opening turn takes a moment to settle.
  await page.waitForTimeout(6000)
  const viewerRest = await page.evaluate(idleFrames, 'viewer')
  await page.getByRole('button', { name: 'Spin slowly' }).click()
  await page.waitForTimeout(500)
  rows.push({ profile: name, part: 'vitrine, spinning', ...(await page.evaluate(record, { scene: 'viewer', seconds: 4 })) })
  console.log(`  frames drawn in 2 s of rest: story ${rest}, vitrine ${viewerRest}`)
  await context.close()
}
console.table(rows)
await browser.close()
await server.close()
process.exit(0)
