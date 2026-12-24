import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Color, Vector3, type DirectionalLight } from 'three'
import { damp } from '@/utils/camera'
import type { JewelLight } from './light'

type Props = {
  light: JewelLight
  room: string
  /** Keeps the lamp in place for people who asked for less motion. */
  still?: boolean
}

/** A lamp in the visitor's hand. Moving the pointer makes the stones flash. */
export function Torch({ light, room, still = false }: Props) {
  const invalidate = useThree((state) => state.invalidate)
  const lamp = useRef<DirectionalLight>(null)
  const goal = useRef({ x: 0.3, y: 0.45 })
  const now = useRef({ x: 0.3, y: 0.45 })
  const roomGoal = useRef(new Color(room))

  useEffect(() => {
    roomGoal.current.set(room)
    invalidate()
  }, [room, invalidate])

  useEffect(() => {
    if (still) return
    const follow = (event: PointerEvent) => {
      goal.current.x = (event.clientX / window.innerWidth) * 2 - 1
      goal.current.y = 1 - (event.clientY / window.innerHeight) * 2
      invalidate()
    }
    window.addEventListener('pointermove', follow, { passive: true })
    return () => window.removeEventListener('pointermove', follow)
  }, [still, invalidate])

  useFrame(({ camera }, delta) => {
    const seconds = Math.min(delta, 1 / 20)
    const at = now.current
    at.x = damp(at.x, goal.current.x, 7, seconds)
    at.y = damp(at.y, goal.current.y, 7, seconds)
    // Held between the eye and the jewel, so it always lights what is in view.
    const direction = light.uTorch.value as Vector3
    direction.set(at.x * 0.95, at.y * 0.85 + 0.12, 0.8).normalize().transformDirection(camera.matrixWorld)
    lamp.current?.position.copy(direction).multiplyScalar(6)

    const colour = light.uRoom.value as Color
    colour.lerp(roomGoal.current, 1 - Math.exp(-5 * seconds))
    const left =
      Math.abs(goal.current.x - at.x) +
      Math.abs(goal.current.y - at.y) +
      Math.abs(colour.r - roomGoal.current.r) +
      Math.abs(colour.g - roomGoal.current.g) +
      Math.abs(colour.b - roomGoal.current.b)
    if (left > 0.002) invalidate()
  })

  return <directionalLight ref={lamp} intensity={0.9} color="#fff3e2" />
}
