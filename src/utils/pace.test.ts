import { describe, expect, it } from 'vitest'
import { Pace } from './pace'

const run = (pace: Pace, ms: number, frames: number) => {
  for (let i = 0; i < frames; i += 1) pace.frame(ms)
}

describe('Pace', () => {
  it('keeps full resolution while frames are on time', () => {
    const pace = new Pace(1.5)
    run(pace, 16.7, 300)
    expect(pace.dpr).toBe(1.5)
  })

  it('goes down when frames are late, but not without end', () => {
    const pace = new Pace(1.5)
    run(pace, 50, 24)
    expect(pace.dpr).toBeLessThan(1.5)
    run(pace, 200, 600)
    expect(pace.dpr).toBe(0.6)
  })

  it('recovers after a heavy moment', () => {
    const pace = new Pace(1)
    run(pace, 60, 72)
    run(pace, 16.7, 24 * 12)
    expect(pace.dpr).toBe(1)
  })

  it('tries less and less often when trying keeps failing', () => {
    const pace = new Pace(1)
    const raises = (cycles: number) => {
      let count = 0
      for (let i = 0; i < cycles; i += 1) {
        const before = pace.dpr
        // This device is fast enough below 0.8 only.
        run(pace, pace.dpr > 0.8 ? 30 : 16.7, 24)
        if (pace.dpr > before) count += 1
      }
      return count
    }
    const early = raises(20)
    expect(raises(20)).toBeLessThan(early)
  })
})
