import { expect, type Page } from '@playwright/test'
import sharp from 'sharp'

export const viewer = (page: Page) => page.locator('[data-mode]')
export const stage = (page: Page) => page.locator('[data-mode] > div').first()
export const story = (page: Page) => page.locator('[data-story]')

/** Scrolls at once, without the page's smooth scrolling. */
export const jumpTo = (page: Page, selector: string) =>
  page.evaluate((target) => {
    document.documentElement.style.scrollBehavior = 'auto'
    document.querySelector(target)!.scrollIntoView()
  }, selector)

/** Opens the page and goes to the vitrine, the product viewer below the story. */
export async function openVitrine(page: Page, address = '/?viewer=3d') {
  await page.goto(address)
  await jumpTo(page, '#vitrine')
  if (address.includes('3d')) await expect(viewer(page)).toHaveAttribute('data-mode', '3d')
}

/** Average difference between two pictures, from 0 (same) to 255. */
export async function difference(a: Buffer, b: Buffer) {
  const pixels = (image: Buffer) => sharp(image).removeAlpha().raw().toBuffer()
  const [first, second] = await Promise.all([pixels(a), pixels(b)])
  let total = 0
  for (let i = 0; i < first.length; i += 1) total += Math.abs(first[i]! - second[i]!)
  return total / first.length
}

/** Records every file the page asks for. */
export function trackRequests(page: Page) {
  const urls: string[] = []
  page.on('request', (request) => urls.push(new URL(request.url()).href))
  return {
    urls,
    has: (pattern: RegExp) => urls.some((url) => pattern.test(url)),
    models: () => urls.filter((url) => url.endsWith('.glb')).map((url) => url.split('/').at(-1)),
  }
}

/**
 * How far one picture has to move, in pixels, to fit best on the other. Slightly
 * blurred, because facets sparkle differently at every resolution.
 */
export async function offsetBetween(a: Buffer, b: Buffer, reach = 8) {
  const grey = (image: Buffer) => sharp(image).greyscale().blur(1.5).raw().toBuffer({ resolveWithObject: true })
  const [first, second] = await Promise.all([grey(a), grey(b)])
  const { width, height, channels } = first.info
  let best = { x: 0, y: 0, score: Infinity }
  for (let y = -reach; y <= reach; y += 1) {
    for (let x = -reach; x <= reach; x += 1) {
      let score = 0
      for (let row = reach; row < height - reach; row += 2) {
        for (let column = reach; column < width - reach; column += 2) {
          const here = first.data[(row * width + column) * channels]!
          score += Math.abs(here - second.data[((row + y) * width + column + x) * channels]!)
        }
      }
      if (score < best.score) best = { x, y, score }
    }
  }
  return { x: best.x, y: best.y }
}
