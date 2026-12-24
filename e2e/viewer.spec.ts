import { expect, test } from '@playwright/test'
import { difference, jumpTo, offsetBetween, openVitrine, stage, trackRequests, viewer } from './helpers'

test('downloads the model once, however often 3D is reopened', async ({ page }) => {
  const requests = trackRequests(page)
  await openVitrine(page)
  await page.getByRole('button', { name: 'Show photos' }).click()
  await expect(viewer(page).locator('canvas')).toHaveCount(0)
  await page.getByRole('button', { name: 'Open in 3D' }).click()
  await expect(viewer(page)).toHaveAttribute('data-mode', '3d')
  expect(requests.models().filter((name) => name === 'braise.glb')).toHaveLength(1)
})

test('the 3D view lines up with the photo it replaces', async ({ page }) => {
  // Less motion means no opening turn, so both show the same moment.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openVitrine(page, '/?viewer=photos')
  await expect(page.getByRole('button', { name: 'Open in 3D' })).toBeVisible()
  const photo = await stage(page).screenshot()
  await page.getByRole('button', { name: 'Open in 3D' }).click()
  await expect(viewer(page)).toHaveAttribute('data-mode', '3d')
  await page.waitForTimeout(600)
  const scene = await stage(page).screenshot()

  await page.getByRole('button', { name: 'Side' }).click()
  await page.waitForTimeout(600)
  const other = await stage(page).screenshot()
  const [same, turned] = [await difference(photo, scene), await difference(photo, other)]
  const offset = await offsetBetween(photo, scene)
  console.log(`photo to 3D: ${offset.x}, ${offset.y} px apart, difference ${same.toFixed(2)}, to another angle ${turned.toFixed(2)}`)
  expect(Math.max(Math.abs(offset.x), Math.abs(offset.y))).toBeLessThanOrEqual(1)
  expect(same).toBeLessThan(turned / 3)
})

test('turns with the mouse, the keyboard and the angle buttons', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openVitrine(page)
  await page.waitForTimeout(600)
  const start = await stage(page).screenshot()

  const box = (await stage(page).boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 160, box.y + box.height / 2, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(900)
  const dragged = await stage(page).screenshot()
  expect(await difference(start, dragged)).toBeGreaterThan(4)

  await page.getByRole('button', { name: 'Reset the view' }).click()
  await page.waitForTimeout(600)
  expect(await difference(start, await stage(page).screenshot())).toBeLessThan(1)

  await page.getByRole('button', { name: 'Turn right' }).focus()
  await page.keyboard.press('Enter')
  await page.waitForTimeout(600)
  expect(await difference(start, await stage(page).screenshot())).toBeGreaterThan(4)
})

test('switches stones without reloading the model', async ({ page }) => {
  const requests = trackRequests(page)
  await openVitrine(page)
  const before = await stage(page).screenshot()
  await page.locator('#vitrine').getByRole('radio', { name: 'Sapphire' }).check({ force: true })
  await page.waitForTimeout(1500)
  expect(await difference(before, await stage(page).screenshot())).toBeGreaterThan(3)
  expect(requests.models().filter((name) => name === 'braise.glb')).toHaveLength(1)
})

test('the mouse wheel scrolls the page instead of zooming', async ({ page }) => {
  await openVitrine(page)
  await stage(page).hover()
  const before = await page.evaluate(() => window.scrollY)
  await page.mouse.wheel(0, -400)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(before - 200)
})

test('the vitrine opens its own scene only once it is in view', async ({ page }) => {
  await page.goto('/?viewer=3d')
  await expect(page.locator('[data-story="3d"]')).toBeVisible()
  await expect(viewer(page).locator('canvas')).toHaveCount(0)
  await jumpTo(page, '#vitrine')
  await expect(viewer(page).locator('canvas')).toHaveCount(1)
})

test('photos never load 3D code', async ({ page }) => {
  const requests = trackRequests(page)
  await openVitrine(page, '/?viewer=photos')
  await expect(page.getByRole('button', { name: 'Open in 3D' })).toBeVisible()
  await page.getByRole('button', { name: 'Top' }).click()
  await expect(stage(page).getByRole('img', { name: /from above/ })).toBeVisible()
  expect(requests.has(/ViewerCanvas|\.glb/)).toBe(false)
})

test.describe('when 3D fails, the photo stays', () => {
  const failures = {
    'missing model': ['**/*.glb', { status: 404, body: 'Not found' }],
    'broken model': ['**/*.glb', { status: 200, body: 'This is not a model.' }],
  } as const

  for (const [name, [url, response]] of Object.entries(failures)) {
    test(name, async ({ page }) => {
      await page.route(url, (route) => route.fulfill(response))
      await page.goto('/?viewer=3d')
      await jumpTo(page, '#vitrine')
      await expect(page.getByText('The 3D view didn’t load')).toBeVisible()
      await expect(stage(page).getByRole('img')).toBeVisible()

      // Once the cause is gone, trying again works without reloading the page.
      await page.unroute(url)
      await page.getByRole('button', { name: 'Try 3D again' }).click()
      await expect(viewer(page)).toHaveAttribute('data-mode', '3d')
    })
  }

  test('blocked 3D code', async ({ page }) => {
    await page.route(/(Viewer|Story)Canvas/, (route) => route.abort())
    await page.goto('/?viewer=3d')
    await jumpTo(page, '#vitrine')
    await expect(page.getByText('The 3D view didn’t load')).toBeVisible()
    await expect(stage(page).getByRole('img')).toBeVisible()
  })

  test('no WebGL', async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null
    })
    const requests = trackRequests(page)
    await page.goto('/?viewer=3d')
    await jumpTo(page, '#vitrine')
    await expect(page.getByText('This browser can’t show 3D')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Open in 3D' })).toHaveCount(0)
    expect(requests.has(/ViewerCanvas|\.glb/)).toBe(false)
  })

  test('the graphics driver resets', async ({ page }) => {
    await page.goto('/?viewer=3d')
    await jumpTo(page, '#vitrine')
    await expect(viewer(page)).toHaveAttribute('data-mode', '3d')
    await viewer(page).locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
      canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext()
    })
    await expect(page.getByText('The 3D view didn’t load')).toBeVisible()
    await expect(stage(page).getByRole('img')).toBeVisible()
  })
})

test.describe('visitors who start with photos', () => {
  test('less motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openVitrine(page, '/')
    await expect(page.getByText('Your device asks for less motion')).toBeVisible()
    await page.getByRole('button', { name: 'Open in 3D' }).click()
    await expect(viewer(page)).toHaveAttribute('data-mode', '3d')
  })

  test('data saver', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
    })
    const requests = trackRequests(page)
    await openVitrine(page, '/')
    await expect(page.getByText('Data saver is on')).toBeVisible()
    expect(requests.has(/ViewerCanvas|\.glb/)).toBe(false)
  })
})
