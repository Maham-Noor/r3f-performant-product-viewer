import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom has no layout, so these don't exist. Tests decide what they answer.
const media = { reduce: false }
export const setReducedMotion = (on: boolean) => void (media.reduce = on)

window.matchMedia = (query: string) =>
  ({
    matches: query.includes('reduced-motion') && media.reduce,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList

type Callback = (entries: { isIntersecting: boolean }[]) => void
const observers = new Set<Callback>()
/** Pretends the visitor scrolled the viewer into or out of view. */
export const setInView = (isIntersecting: boolean) =>
  observers.forEach((callback) => callback([{ isIntersecting }]))

window.IntersectionObserver = class {
  callback: Callback
  constructor(callback: Callback) {
    this.callback = callback
  }
  observe() {
    observers.add(this.callback)
  }
  disconnect() {
    observers.delete(this.callback)
  }
} as unknown as typeof IntersectionObserver

afterEach(() => {
  cleanup()
  observers.clear()
  setReducedMotion(false)
  vi.restoreAllMocks()
})
