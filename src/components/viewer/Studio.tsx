import { ContactShadows } from '@react-three/drei'
import { useLoader, useThree } from '@react-three/fiber'
import { useLayoutEffect } from 'react'
import { StudioLightLoader } from '@/services/studioLight'
import type { QualitySettings } from '@/utils/quality'

const LIGHT_URL = `${import.meta.env.BASE_URL}studio.webp`

/**
 * Lights the product like a photo studio. Drei's `Stage` and its lighting
 * presets download an HDR image from a CDN, which Drei itself advises against
 * in production. This light is our own: see StudioPanels.tsx.
 */
export function Studio({ quality, floor }: { quality: QualitySettings; floor: boolean }) {
  const light = useLoader(StudioLightLoader, LIGHT_URL)
  const get = useThree((state) => state.get)

  useLayoutEffect(() => {
    const { scene } = get()
    scene.environment = light
    scene.environmentIntensity = 1.25
    return () => {
      scene.environment = null
    }
  }, [get, light])

  return (
    <>
      <ambientLight intensity={0.2} />
      <directionalLight
        position={[-2.2, 4, 2.6]}
        intensity={1.6}
        castShadow={quality.selfShadow > 0}
        shadow-mapSize={[quality.selfShadow || 1, quality.selfShadow || 1]}
        shadow-camera-left={-1.4}
        shadow-camera-right={1.4}
        shadow-camera-top={1.4}
        shadow-camera-bottom={-1.4}
        shadow-camera-near={1}
        shadow-camera-far={8}
        shadow-bias={-0.0004}
        shadow-normalBias={0.012}
        shadow-radius={5}
      />
      {floor && <FloorShadow resolution={quality.contactShadow} />}
    </>
  )
}

function FloorShadow({ resolution }: { resolution: number }) {
  return (
    <>
      {/* Two layers: a tight dark one where the product touches, a wide soft one. */}
      <ContactShadows
        frames={1}
        position={[0, -0.002, 0]}
        scale={3}
        far={0.25}
        blur={0.8}
        opacity={0.55}
        resolution={resolution}
      />
      <ContactShadows
        frames={1}
        position={[0, -0.004, 0]}
        scale={5}
        far={1.2}
        blur={2.6}
        opacity={0.5}
        resolution={resolution / 2}
      />
    </>
  )
}
