import { useThree } from '@react-three/fiber'
import { useLayoutEffect, useState } from 'react'
import { createLight, drawStudio } from './light'

/** The light of one scene. Every stone in it shares these values. */
export function useJewelLight() {
  const gl = useThree((state) => state.gl)
  const [light] = useState(createLight)

  useLayoutEffect(() => {
    const target = drawStudio(gl)
    Object.assign(light.uStudio, { value: target.texture })
    return () => target.dispose()
  }, [gl, light])

  return light
}
