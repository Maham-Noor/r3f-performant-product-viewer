import type { DeviceCapability } from '@/services/deviceCapability'

export type ViewerChoice = 'auto' | '3d' | 'photos'

export type PhotoReason =
  | 'waiting'
  | 'chosen'
  | 'unsupported'
  | 'failed'
  | 'reduced-motion'
  | 'save-data'
  | 'low-power'

export type ViewerMode =
  | { show: '3d' }
  | { show: 'photos'; reason: PhotoReason; canOpen3d: boolean }

type Input = {
  /** What the visitor picked. It wins over every guess, except missing WebGL. */
  choice: ViewerChoice
  capability: DeviceCapability | null
  reducedMotion: boolean
  failed: boolean
}

/** Decides between the 3D scene and the photos. The only place that does. */
export function resolveViewerMode({ choice, capability, reducedMotion, failed }: Input): ViewerMode {
  const photos = (reason: PhotoReason, canOpen3d = true): ViewerMode => ({
    show: 'photos',
    reason,
    canOpen3d,
  })
  if (!capability) return photos('waiting', false)
  if (!capability.webgl) return photos('unsupported', false)
  if (failed) return photos('failed')
  if (choice === 'photos') return photos('chosen')
  if (choice === '3d') return { show: '3d' }
  if (reducedMotion) return photos('reduced-motion')
  if (capability.saveData) return photos('save-data')
  if (!capability.capable) return photos('low-power')
  return { show: '3d' }
}
