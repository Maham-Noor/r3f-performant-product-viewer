import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StoryClock } from './clock'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('StoryClock', () => {
  it('glides to the scroll position, then stops asking for frames', () => {
    const clock = new StoryClock()
    const seen: number[] = []
    clock.subscribe((t) => seen.push(t))
    clock.scrollTo(1)
    vi.advanceTimersByTime(100)
    expect(clock.now).toBeGreaterThan(0)
    expect(clock.now).toBeLessThan(1)
    vi.advanceTimersByTime(4000)
    expect(clock.now).toBe(1)
    const count = seen.length
    vi.advanceTimersByTime(4000)
    expect(seen).toHaveLength(count)
  })

  it('jumps when gliding is off', () => {
    const clock = new StoryClock()
    clock.scrollTo(3, true)
    expect(clock.now).toBe(3)
  })

  it('does not race through the story when the page jumps', () => {
    const clock = new StoryClock()
    clock.scrollTo(6)
    expect(clock.now).toBe(6)
    expect(clock.liveliness()).toBe(1)
  })

  it('falls asleep after the last move', () => {
    const clock = new StoryClock()
    expect(clock.liveliness()).toBe(0)
    clock.wake()
    expect(clock.liveliness()).toBe(1)
    vi.advanceTimersByTime(7001)
    expect(clock.liveliness()).toBe(0)
  })

  it('keeps spinning when thrown, and always comes to rest at the start', () => {
    const clock = new StoryClock()
    clock.grab()
    for (let i = 0; i < 5; i += 1) clock.drag(6, 0.016)
    clock.release(true)
    const released = clock.turn
    clock.advance(0.016)
    expect(clock.turn).toBeGreaterThan(released)
    let frames = 0
    while (clock.advance(0.016) && frames < 2000) frames += 1
    expect(frames).toBeLessThan(1000)
    expect(clock.turn).toBe(0)
  })

  it('does not spin when held still before letting go', () => {
    const clock = new StoryClock()
    clock.grab()
    clock.drag(20, 0.016)
    clock.release(false)
    clock.advance(0.016)
    expect(clock.turn).toBeLessThanOrEqual(20)
  })
})
