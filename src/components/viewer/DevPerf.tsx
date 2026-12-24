import { useThree, type RootState } from '@react-three/fiber'
import { Perf } from 'r3f-perf'
import { useEffect } from 'react'

/** Development only. Add `?perf` to the address for FPS, draw calls and memory. */
export default function DevPerf({ scene }: { scene: 'story' | 'viewer' }) {
  const get = useThree((state) => state.get)

  // Lets scripts/measure-3d.mjs read the same numbers.
  useEffect(() => {
    const scenes = ((window as unknown as { __r3f?: Record<string, () => RootState> }).__r3f ??= {})
    scenes[scene] = get
    return () => {
      delete scenes[scene]
    }
  }, [get, scene])

  return new URLSearchParams(window.location.search).has('perf') ? <Perf position="bottom-left" /> : null
}
