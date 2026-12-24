import { describe, expect, it } from 'vitest'
import { BASE_FOV, damp, fitFov, nearestAngle } from './camera'

describe('fitFov', () => {
  it('matches the poster at the poster’s shape and wider', () => {
    expect(fitFov(1.5)).toBe(BASE_FOV)
    expect(fitFov(2.4)).toBe(BASE_FOV)
  })

  it('keeps the same width in view on a narrow stage', () => {
    const width = (aspect: number) => Math.tan((fitFov(aspect) * Math.PI) / 360) * aspect
    expect(width(0.8)).toBeCloseTo(width(1.5), 10)
  })
})

describe('nearestAngle', () => {
  const degrees = (value: number) => (value * Math.PI) / 180

  it.each([
    [0, 0, 0],
    [170, -170, 190],
    [-170, 170, -190],
    [725, 10, 730],
    [0, 90, 90],
  ])('from %d° to %d° ends at %d°', (from, to, expected) => {
    expect(nearestAngle(degrees(from), degrees(to))).toBeCloseTo(degrees(expected), 8)
  })
})

describe('damp', () => {
  it('covers the same distance at 60 and 120 frames a second', () => {
    const run = (fps: number) => {
      let value = 0
      for (let frame = 0; frame < fps / 2; frame += 1) value = damp(value, 1, 5, 1 / fps)
      return value
    }
    expect(run(60)).toBeCloseTo(run(120), 8)
  })
})
