import { expect, test } from '@playwright/test'
import { difference, jumpTo, story, trackRequests } from './helpers'

test('every chapter plays in 3D, from our own files only', async ({ page, baseURL }) => {
  const requests = trackRequests(page)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/?viewer=3d')
  await expect(story(page)).toHaveAttribute('data-story', '3d')
  let before = await page.screenshot()
  for (const chapter of ['#braise', '#seve', '#onde']) {
    await jumpTo(page, chapter)
    await page.waitForTimeout(1500)
    const now = await page.screenshot()
    expect(await difference(before, now)).toBeGreaterThan(8)
    before = now
  }
  expect(requests.models().sort()).toEqual(['braise.glb', 'onde.glb', 'seve.glb'])
  expect(requests.urls.filter((url) => url.startsWith('http') && !url.startsWith(baseURL!))).toEqual([])
  expect(errors).toEqual([])
})

test('dragging turns the jewel', async ({ page }) => {
  await page.goto('/?viewer=3d')
  await expect(story(page)).toHaveAttribute('data-story', '3d')
  // Wait until the opening sway is over, so only the drag can change the picture.
  await page.waitForTimeout(8000)
  const { width, height } = page.viewportSize()!
  await page.mouse.move(width / 2 - 100, height * 0.6)
  await page.waitForTimeout(300)
  const before = await page.screenshot()
  await page.mouse.down()
  await expect(story(page)).toHaveAttribute('data-turning', '')
  await page.mouse.move(width / 2 + 200, height * 0.6, { steps: 8 })
  const turned = await page.screenshot()
  await page.mouse.up()
  await expect(story(page)).not.toHaveAttribute('data-turning')
  expect(await difference(before, turned)).toBeGreaterThan(5)
})

test('a stone picked in the story is also in the vitrine', async ({ page }) => {
  await page.goto('/?viewer=photos#seve')
  await page.locator('#seve').getByRole('radio', { name: 'Aquamarine' }).check({ force: true })
  await page.getByRole('link', { name: /Sève a bib necklace/ }).click()
  const vitrine = page.locator('#vitrine')
  await expect(vitrine.getByRole('radio', { name: 'Sève' })).toBeChecked()
  await expect(vitrine.getByRole('radio', { name: 'Aquamarine' })).toBeChecked()
  await expect(vitrine.getByRole('img', { name: /Sève.*aquamarine/ })).toBeVisible()
})

test('photos tell the same story without any 3D code', async ({ page }) => {
  const requests = trackRequests(page)
  await page.goto('/?viewer=photos')
  await expect(story(page)).toHaveAttribute('data-story', 'photos')
  for (const [chapter, name] of [['#braise', /Braise/], ['#seve', /Sève/], ['#onde', /Onde/]] as const) {
    await jumpTo(page, chapter)
    await expect(page.locator(chapter).getByRole('img', { name })).toBeVisible()
  }
  expect(requests.has(/StoryCanvas|ViewerCanvas|\.glb/)).toBe(false)
})

test('less motion means photos and no gliding', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.waitForTimeout(2500)
  await expect(story(page)).toHaveAttribute('data-story', 'photos')
  await expect(story(page).locator('canvas')).toHaveCount(0)
})

test('3D waits until the page itself has loaded', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' })
  await expect.poll(() => page.evaluate(() => performance.getEntriesByType('resource').some(({ name }) => /StoryCanvas/.test(name)))).toBe(true)
  const { loaded, first } = await page.evaluate(() => ({
    loaded: performance.getEntriesByType('navigation')[0]!.toJSON().loadEventStart as number,
    first: Math.min(
      ...performance.getEntriesByType('resource').filter(({ name }) => /StoryCanvas|detect-gpu|\.glb/.test(name)).map(({ startTime }) => startTime),
    ),
  }))
  expect(first).toBeGreaterThanOrEqual(loaded)
})

test('the page is complete before any script runs', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto('http://localhost:4180/')
  await expect(page.getByRole('heading', { name: 'Isaure', level: 1 })).toBeVisible()
  await expect(page.locator('#top').getByRole('img')).toBeVisible()
  for (const name of ['Braise', 'Sève', 'Onde']) {
    await expect(page.getByRole('heading', { name, level: 2 })).toBeAttached()
  }
  await expect(page.getByText('$48,000')).toBeVisible()
  await context.close()
})

test('when 3D breaks halfway, the photos take over', async ({ page }) => {
  await page.goto('/?viewer=3d')
  await expect(story(page)).toHaveAttribute('data-story', '3d')
  await story(page).locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext()
  })
  await expect(story(page)).toHaveAttribute('data-story', 'photos')
  await expect(page.locator('#top').getByRole('img')).toBeVisible()
})

test('back to the top travels behind a closed aperture, not through every scene', async ({ page }) => {
  await page.goto('/?viewer=3d')
  await expect(story(page)).toHaveAttribute('data-story', '3d')
  await page.waitForTimeout(2500)
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.waitForTimeout(800)
  await page.evaluate(() => {
    const seen = { positions: new Set<number>(), gaps: [] as number[] }
    Object.assign(window, { seen })
    const start = performance.now()
    let last = start
    const watch = (now: number) => {
      seen.positions.add(Math.round(window.scrollY))
      seen.gaps.push(now - last)
      last = now
      if (now - start < 1900) requestAnimationFrame(watch)
    }
    requestAnimationFrame(watch)
  })
  await page.getByRole('link', { name: 'Back to the top' }).click()
  await page.waitForTimeout(2100)
  const { positions, gaps } = await page.evaluate(() => {
    const { seen } = window as unknown as { seen: { positions: Set<number>; gaps: number[] } }
    return { positions: [...seen.positions], gaps: seen.gaps.slice(1).sort((a, b) => a - b) }
  })
  console.log(
    `back to top: ${gaps.length} frames, middle ${gaps[gaps.length >> 1]!.toFixed(0)} ms, slowest 5% ${gaps[Math.floor(gaps.length * 0.95)]!.toFixed(0)} ms`,
  )
  // One jump: only the start and the end were ever on screen.
  expect(positions).toHaveLength(2)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await expect(page.locator('#top')).toBeFocused()
  await expect(page.locator('[data-passage]')).toBeHidden()
})

test('the three jewels stay in place while the vitrine slides over them', async ({ page }, testInfo) => {
  await page.goto('/?viewer=3d')
  await expect(story(page)).toHaveAttribute('data-story', '3d')
  await page.waitForTimeout(2500)
  /** Scrolls until the vitrine covers this much of the screen. */
  const cover = (part: number) =>
    page.evaluate((share) => {
      const { top } = document.querySelector('#vitrine')!.getBoundingClientRect()
      window.scrollTo(0, window.scrollY + top - window.innerHeight * (1 - share))
    }, part)
  const { width, height } = page.viewportSize()!
  const clip = { x: 0, y: 0, width, height: Math.round(height * 0.55) }
  await cover(0.02)
  // Long enough for the jewels to stop swaying.
  await page.waitForTimeout(9000)
  const before = await page.screenshot({ clip })
  await cover(0.4)
  await page.waitForTimeout(120)
  const after = await page.screenshot({ clip })
  await testInfo.attach('before', { body: before, contentType: 'image/png' })
  await testInfo.attach('after', { body: after, contentType: 'image/png' })
  expect(await difference(before, after)).toBeLessThan(2.5)
})

for (const [width, height] of [[1536, 730], [1366, 620], [1920, 900], [390, 664]] as const) {
  test(`the big name stays clear of the logo at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/?viewer=photos')
    const top = await page.evaluate(() => {
      const name = document.querySelector('h1')!
      const range = document.createRange()
      range.selectNodeContents(name)
      const context = document.createElement('canvas').getContext('2d')!
      const style = getComputedStyle(name)
      context.font = `${style.fontSize} ${style.fontFamily}`
      const ink = context.measureText(name.textContent!)
      // The line box is centred on the font's own height.
      const box = range.getBoundingClientRect()
      return box.top + ink.fontBoundingBoxAscent - ink.actualBoundingBoxAscent
    })
    const logo = await page.locator('header a').first().boundingBox()
    expect(top).toBeGreaterThan(logo!.y + logo!.height)
  })
}
