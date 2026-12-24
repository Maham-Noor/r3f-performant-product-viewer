import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Pace } from '@/utils/pace'

/** Without a new frame for this long, the scene counts as still. */
const STILL_MS = 220

/**
 * Lowers the resolution while the scene can't keep up, and draws one sharp
 * picture as soon as it stands still. Drei's PerformanceMonitor expects constant
 * rendering: with `frameloop="demand"` it reads every pause as a slowdown.
 */
export function AdaptiveQuality() {
  const get = useThree((state) => state.get)
  const pace = useRef<Pace | null>(null)
  const full = useRef(1)
  const timer = useRef(0)
  const sharp = useRef<'no' | 'asked' | 'drawn'>('no')

  useEffect(() => () => clearTimeout(timer.current), [])

  useFrame((state, delta) => {
    if (!pace.current) {
      full.current = state.viewport.dpr
      pace.current = new Pace(full.current)
    }
    const { current } = pace
    // This frame is the sharp picture itself.
    if (sharp.current === 'asked') {
      sharp.current = 'drawn'
      return
    }
    // Something moves again.
    if (sharp.current === 'drawn') {
      sharp.current = 'no'
      current.pause()
      state.setDpr(current.dpr)
    } else if (delta > 0.25) current.pause()
    else if (current.frame(delta * 1000)) state.setDpr(current.dpr)

    clearTimeout(timer.current)
    if (current.dpr >= full.current) return
    timer.current = window.setTimeout(() => {
      sharp.current = 'asked'
      get().setDpr(full.current)
    }, STILL_MS)
  })

  return null
}
