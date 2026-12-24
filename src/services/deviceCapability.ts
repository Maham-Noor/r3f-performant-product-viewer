import type { TierResult } from 'detect-gpu'
import type { Quality } from '@/types/viewer'

export type DeviceCapability = {
  webgl: boolean
  /** Whether 3D should open without being asked for. */
  capable: boolean
  saveData: boolean
  quality: Quality
  gpu?: string
}

export type DeviceSignals = {
  saveData: boolean
  /** Undefined outside Chromium, which means "unknown", never "weak". */
  memory?: number
  cores?: number
  slowNetwork: boolean
}

/** Turns raw measurements into a decision. Pure, so every case can be tested. */
export function assessDevice(
  gpu: Pick<TierResult, 'tier' | 'type' | 'isMobile' | 'gpu'>,
  { saveData, memory, cores, slowNetwork }: DeviceSignals,
): DeviceCapability {
  const mobile = Boolean(gpu.isMobile)
  const lowMemory = memory !== undefined && memory < 4
  // The benchmark list can't know every new phone. An unknown GPU next to
  // plenty of memory and cores is a new phone, not a weak one.
  const unknownButStrong = gpu.type === 'FALLBACK' && (memory ?? 0) >= 8 && (cores ?? 0) >= 8
  const tier = unknownButStrong ? Math.max(gpu.tier, 2) : gpu.tier

  const capable = tier >= (mobile ? 2 : 1) && !lowMemory && !slowNetwork
  const quality: Quality = !capable || tier < 2 ? 'low' : tier >= 3 && !mobile ? 'high' : 'medium'
  return { webgl: true, capable, saveData, quality, gpu: gpu.gpu }
}

type Connection = { saveData?: boolean; effectiveType?: string }

function readSignals(): DeviceSignals {
  const { connection, deviceMemory } = navigator as Navigator & {
    connection?: Connection
    deviceMemory?: number
  }
  return {
    saveData: Boolean(connection?.saveData),
    memory: deviceMemory,
    cores: navigator.hardwareConcurrency,
    slowNetwork: ['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? ''),
  }
}

function openContext(options?: WebGLContextAttributes) {
  try {
    return document.createElement('canvas').getContext('webgl2', options)
  } catch {
    return null
  }
}

const withTimeout = <T>(promise: Promise<T>, ms: number) =>
  Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Timed out')), ms)),
  ])

async function detect(): Promise<DeviceCapability> {
  const signals = readSignals()
  // Refuses software rendering, where the processor imitates a graphics card.
  const hardware = openContext({ failIfMajorPerformanceCaveat: true })
  const context = hardware ?? openContext()
  if (!context) return { webgl: false, capable: false, saveData: signals.saveData, quality: 'low' }

  try {
    if (!hardware) return assessDevice({ tier: 0, type: 'BLOCKLISTED' }, signals)
    // Its own small chunk, so it never delays the page. The benchmark files are
    // ours too: by default the library fetches them from unpkg.com.
    const { getGPUTier } = await import('detect-gpu')
    const benchmarksURL = `${import.meta.env.BASE_URL}gpu-benchmarks`
    const gpu = await withTimeout(getGPUTier({ glContext: context, benchmarksURL }), 3000)
    return assessDevice(gpu, signals)
  } catch {
    // Unknown is not weak: judge by the other signals.
    return assessDevice({ tier: 1, type: 'FALLBACK' }, signals)
  } finally {
    // Browsers only allow a handful of contexts at once, so hand it back.
    context.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

let result: Promise<DeviceCapability> | undefined

/** Measures the device once per visit, however many viewers ask. */
export function getDeviceCapability() {
  result ??= detect()
  return result
}
