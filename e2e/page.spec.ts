import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { jumpTo, openVitrine, story, viewer } from './helpers'

/** In two halves, so they can run side by side. */
const halves = { story: ['#top', '#braise', '#seve'], 'story and vitrine': ['#onde', '#vitrine'] }

for (const mode of ['3d', 'photos']) {
  for (const [name, places] of Object.entries(halves)) {
    test(`has no accessibility problems in ${mode}, ${name}`, async ({ page }) => {
      await page.goto(`/?viewer=${mode}`)
      await expect(story(page)).toHaveAttribute('data-story', mode)
      // Checked where text has settled. Halfway through a fade it is meant to be faint.
      for (const place of places) {
        await jumpTo(page, place)
        await page.waitForTimeout(900)
        const { violations } = await new AxeBuilder({ page }).include(place).analyze()
        expect(violations.map(({ id, nodes }) => `${place}: ${id} ${nodes[0]?.html}`)).toEqual([])
      }
    })
  }

  test(`has no structural accessibility problems in ${mode}`, async ({ page }) => {
    await page.goto(`/?viewer=${mode}`)
    await expect(story(page)).toHaveAttribute('data-story', mode)
    // Contrast is checked above, place by place.
    const { violations } = await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze()
    expect(violations.map(({ id, nodes }) => `${id} ${nodes[0]?.html}`)).toEqual([])
  })
}

test('nothing moves while 3D arrives', async ({ page }) => {
  await page.addInitScript(() => {
    const shifts: number[] = []
    Object.assign(window, { shifts })
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) shifts.push((entry as unknown as { value: number }).value)
    }).observe({ type: 'layout-shift', buffered: true })
  })
  await page.goto('/?viewer=3d')
  await expect(story(page)).toHaveAttribute('data-story', '3d')
  await jumpTo(page, '#vitrine')
  await expect(viewer(page)).toHaveAttribute('data-mode', '3d')
  await page.waitForTimeout(500)
  const shifts = await page.evaluate(() => (window as unknown as { shifts: number[] }).shifts)
  const total = shifts.reduce((sum, value) => sum + value, 0)
  console.log(`layout shift: ${total.toFixed(4)}`)
  expect(total).toBeLessThan(0.02)
})

for (const width of [320, 360, 768, 1024, 1440, 1920]) {
  test(`fits a ${width}px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await openVitrine(page, '/?viewer=photos')
    await expect(page.getByRole('button', { name: 'Open in 3D' })).toBeVisible()
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(extra).toBe(0)
  })
}
