import { describe, expect, it } from 'vitest'
import type { DeviceCapability } from '@/services/deviceCapability'
import { resolveViewerMode } from './viewerMode'

const strong: DeviceCapability = { webgl: true, capable: true, saveData: false, quality: 'high' }
const base = { choice: 'auto', capability: strong, reducedMotion: false, failed: false } as const

describe('resolveViewerMode', () => {
  it('opens 3D by itself on a capable device', () => {
    expect(resolveViewerMode(base)).toEqual({ show: '3d' })
  })

  it('shows photos until the device has been measured', () => {
    expect(resolveViewerMode({ ...base, capability: null, choice: '3d' })).toMatchObject({
      show: 'photos',
      reason: 'waiting',
      canOpen3d: false,
    })
  })

  it('never offers 3D without WebGL, even when asked', () => {
    const capability = { ...strong, webgl: false }
    expect(resolveViewerMode({ ...base, capability, choice: '3d' })).toMatchObject({
      reason: 'unsupported',
      canOpen3d: false,
    })
  })

  it.each([
    ['reduced-motion', { reducedMotion: true }],
    ['save-data', { capability: { ...strong, saveData: true } }],
    ['low-power', { capability: { ...strong, capable: false } }],
  ] as const)('starts with photos for %s, and lets the visitor open 3D', (reason, change) => {
    expect(resolveViewerMode({ ...base, ...change })).toEqual({ show: 'photos', reason, canOpen3d: true })
    expect(resolveViewerMode({ ...base, ...change, choice: '3d' })).toEqual({ show: '3d' })
  })

  it('goes back to photos after a failure', () => {
    expect(resolveViewerMode({ ...base, choice: '3d', failed: true })).toMatchObject({ reason: 'failed' })
  })

  it('respects a visitor who prefers photos', () => {
    expect(resolveViewerMode({ ...base, choice: 'photos' })).toMatchObject({ reason: 'chosen' })
  })
})
