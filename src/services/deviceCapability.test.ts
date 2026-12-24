import { describe, expect, it } from 'vitest'
import { assessDevice, type DeviceSignals } from './deviceCapability'

const laptop: DeviceSignals = { saveData: false, memory: 8, cores: 8, slowNetwork: false }

describe('assessDevice', () => {
  it('gives a strong desktop the full experience', () => {
    const device = assessDevice({ tier: 3, type: 'BENCHMARK' }, laptop)
    expect(device).toMatchObject({ capable: true, quality: 'high' })
  })

  it('runs 3D on a modest desktop at low quality', () => {
    const device = assessDevice({ tier: 1, type: 'BENCHMARK' }, laptop)
    expect(device).toMatchObject({ capable: true, quality: 'low' })
  })

  it('never gives a phone more than medium quality', () => {
    const device = assessDevice({ tier: 3, type: 'BENCHMARK', isMobile: true }, laptop)
    expect(device).toMatchObject({ capable: true, quality: 'medium' })
  })

  it('keeps photos on a weak phone', () => {
    const phone = { ...laptop, memory: 4, cores: 8 }
    const device = assessDevice({ tier: 1, type: 'BENCHMARK', isMobile: true }, phone)
    expect(device).toMatchObject({ capable: false, quality: 'low' })
  })

  it('treats an unknown phone with plenty of memory and cores as new, not weak', () => {
    const device = assessDevice({ tier: 1, type: 'FALLBACK', isMobile: true }, laptop)
    expect(device).toMatchObject({ capable: true, quality: 'medium' })
  })

  it('does not count missing memory information against Safari and Firefox', () => {
    const safari = { ...laptop, memory: undefined }
    expect(assessDevice({ tier: 2, type: 'BENCHMARK' }, safari).capable).toBe(true)
  })

  it.each([
    ['little memory', { memory: 2 }],
    ['a slow connection', { slowNetwork: true }],
  ])('keeps photos with %s', (_, signals) => {
    expect(assessDevice({ tier: 3, type: 'BENCHMARK' }, { ...laptop, ...signals }).capable).toBe(false)
  })

  it('keeps photos when the processor imitates a graphics card', () => {
    expect(assessDevice({ tier: 0, type: 'BLOCKLISTED' }, laptop).capable).toBe(false)
  })
})
