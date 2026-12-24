import { expect, test, type Page } from '@playwright/test'
import { difference, openVitrine, stage, story } from './helpers'

/** Real touch input, so the browser itself decides between scrolling and turning. */
async function swipe(page: Page, dx: number, dy: number, over = stage(page)) {
  const client = await page.context().newCDPSession(page)
  const box = (await over.boundingBox())!
  const x = box.x + box.width / 2 - dx / 2
  const y = box.y + box.height / 2 - dy / 2
  const steps = 12
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let step = 1; step <= steps; step += 1) {
    const touchPoints = [{ x: x + (dx * step) / steps, y: y + (dy * step) / steps }]
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints })
    await page.waitForTimeout(16)
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.waitForTimeout(900)
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openVitrine(page)
  await page.waitForTimeout(600)
})

test('a sideways swipe turns the jewel and leaves the page alone', async ({ page }) => {
  const before = await stage(page).screenshot()
  const scrolled = await page.evaluate(() => window.scrollY)
  await swipe(page, 180, 0)
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled)
  expect(await difference(before, await stage(page).screenshot())).toBeGreaterThan(4)
})

test('a vertical swipe over the jewel scrolls the page', async ({ page }) => {
  const scrolled = await page.evaluate(() => window.scrollY)
  await swipe(page, 0, -200)
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(scrolled + 80)
})

test('the story scrolls with a swipe and never traps it', async ({ page }) => {
  await page.evaluate(() => window.scrollTo(0, 0))
  await swipe(page, 0, -300, page.locator('#top'))
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(120)
  await expect(story(page)).not.toHaveAttribute('data-turning')
})
