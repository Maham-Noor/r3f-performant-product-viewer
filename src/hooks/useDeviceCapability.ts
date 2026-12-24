import { useEffect, useState } from 'react'
import { getDeviceCapability, type DeviceCapability } from '@/services/deviceCapability'

/** Null until measured. Waits for `enabled`, because measuring opens WebGL. */
export function useDeviceCapability(enabled: boolean) {
  const [capability, setCapability] = useState<DeviceCapability | null>(null)

  useEffect(() => {
    if (!enabled) return
    let current = true
    void getDeviceCapability().then((result) => {
      if (current) setCapability(result)
    })
    return () => {
      current = false
    }
  }, [enabled])

  return capability
}
