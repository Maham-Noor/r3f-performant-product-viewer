import { describe, expect, it } from 'vitest'
import { brilliant, circle, cushion, leafCut, navette, pear, singleCut, stepCut } from './cuts.mjs'
import { bracelet, necklace, ring } from './pieces.mjs'

const cuts = {
  'round brilliant': brilliant({ outline: circle }),
  'oval brilliant': brilliant({ outline: cushion(1.2, 1), table: 0.54 }),
  'pear brilliant': brilliant({ outline: pear(1.5, 1), table: 0.5 }),
  'single cut': singleCut(),
  'pear leaf': leafCut(pear(1.75, 1), 12),
  navette: leafCut(navette(2.1, 1), 12),
  'emerald cut': stepCut(1.32, 1, 0.3),
}

describe.each(Object.entries(cuts))('%s', (_, { positions, normals }) => {
  it('is closed: every edge belongs to two faces', () => {
    // The volume enclosed is the same from any viewpoint only without holes.
    const volume = (ox, oy, oz) => {
      let sum = 0
      for (let i = 0; i < positions.length; i += 9) {
        const [a, b, c] = [0, 3, 6].map((k) => [positions[i + k] - ox, positions[i + k + 1] - oy, positions[i + k + 2] - oz])
        sum +=
          a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])
      }
      return sum / 6
    }
    expect(volume(0, 0, 0)).toBeGreaterThan(0.3)
    expect(volume(5, 3, -4)).toBeCloseTo(volume(0, 0, 0), 3)
  })

  it('has outward faces with unit normals', () => {
    for (let i = 0; i < normals.length; i += 3) {
      const [x, y, z] = normals.slice(i, i + 3)
      expect(Math.hypot(x, y, z)).toBeCloseTo(1, 5)
      expect(x * positions[i] + y * positions[i + 1] + z * positions[i + 2]).toBeGreaterThan(0)
    }
  })
})

it('gives the ruby its fifty-seven facets', () => {
  const { positions, normals } = cuts['oval brilliant']
  const faces = new Set()
  for (let i = 0; i < normals.length; i += 9) {
    if (Math.abs(normals[i + 1]) < 0.05) continue
    const offset = normals[i] * positions[i] + normals[i + 1] * positions[i + 1] + normals[i + 2] * positions[i + 2]
    faces.add([...normals.slice(i, i + 3), offset].map((n) => n.toFixed(4)).join())
  }
  expect(faces.size).toBe(57)
})

it('sets as many stones as the page says', () => {
  const count = (piece) => Object.fromEntries([...piece.cuts].map(([name, { instances }]) => [name, instances.length]))
  expect(count(ring())).toEqual({ center: 1, round: 96, flame: 24 })
  expect(count(necklace())).toEqual({ drop: 1, bud: 8, round: 100, leaf: 47 })
  expect(count(bracelet())).toEqual({ step: 12, round: 108 })
})
