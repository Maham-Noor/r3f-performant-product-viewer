import { describe, expect, it } from 'vitest'
import { colourAt, dives, grounds, irisAt, poseAt, progressAt, type PieceId, HOLD, swayAt } from './timeline'

const pieces: PieceId[] = ['braise', 'seve', 'onde']

describe('poseAt', () => {
  it('moves without jumps, on wide and tall screens', () => {
    for (const piece of pieces) {
      for (const tall of [false, true]) {
        let before = poseAt(piece, 0, tall)
        for (let t = 0.005; t <= 8; t += 0.005) {
          const now = poseAt(piece, t, tall)
          if (before && now) {
            expect(Math.abs(now.at[0] - before.at[0]), `${piece} x at ${t}`).toBeLessThan(0.08)
            expect(Math.abs(now.at[1] - before.at[1]), `${piece} y at ${t}`).toBeLessThan(0.08)
            expect(Math.abs(Math.log(now.size / before.size)), `${piece} size at ${t}`).toBeLessThan(0.12)
          }
          before = now
        }
      }
    }
  })

  it('shows every piece in its own chapter and all three at the end', () => {
    expect(poseAt('braise', 1)).not.toBeNull()
    expect(poseAt('seve', 1)).toBeNull()
    expect(poseAt('seve', 3)).not.toBeNull()
    expect(poseAt('onde', 5)).not.toBeNull()
    for (const piece of pieces) expect(poseAt(piece, 7)).not.toBeNull()
  })

  it('holds all three still while the vitrine slides over them', () => {
    // The vitrine arrives 60svh into a section of 260svh.
    expect(HOLD).toBeLessThan(7 + 60 / 260)
    expect([swayAt(0), swayAt(7), swayAt(HOLD), swayAt(8)]).toEqual([1, 1, 0, 0])
    for (const piece of pieces) {
      for (const tall of [false, true]) expect(poseAt(piece, 7.95, tall)).toEqual(poseAt(piece, HOLD, tall))
    }
  })

  it('has the next piece ready before the stone opens', () => {
    expect(poseAt('seve', dives.braise![0])).not.toBeNull()
    expect(poseAt('onde', dives.seve![0])).not.toBeNull()
  })
})

describe('irisAt', () => {
  it('opens during the dive and is closed again for the portrait', () => {
    const [from, to] = dives.braise!
    expect(irisAt('braise', from)).toBe(0)
    expect(irisAt('braise', to)).toBe(1)
    expect(irisAt('braise', 7)).toBe(0)
    expect(irisAt('onde', 5)).toBe(0)
  })
})

describe('colourAt', () => {
  it('has finished changing before the stone opens', () => {
    expect(colourAt(grounds, 0)).toBe('rgb(61 10 29)')
    expect(colourAt(grounds, dives.braise![0])).toBe('rgb(5 51 39)')
    expect(colourAt(grounds, dives.seve![0])).toBe('rgb(12 26 77)')
  })
})

describe('progressAt', () => {
  const edges = [0, 900, 2400, 3300]
  it('counts sections, whatever their height', () => {
    expect(progressAt(-50, edges)).toBe(0)
    expect(progressAt(450, edges)).toBe(0.5)
    expect(progressAt(900, edges)).toBe(1)
    expect(progressAt(1650, edges)).toBe(1.5)
    expect(progressAt(9999, edges)).toBe(3)
  })
  it('survives a page without sections', () => expect(progressAt(100, [])).toBe(0))
})
