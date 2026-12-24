import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import { PerspectiveCamera, Spherical, Vector3 } from 'three'
import type { ViewerHandle, ViewerView } from '@/types/viewer'
import { clamp, damp, fitFov, nearestAngle } from '@/utils/camera'

const radians = (degrees: number) => (degrees * Math.PI) / 180
const MIN_POLAR = radians(8)
const MAX_POLAR = radians(100)
const MIN_DISTANCE = 2
const MAX_DISTANCE = 8
const DEFAULT_TARGET = [0, 0, 0] as const

type Goal = { orbit: Spherical; target: Vector3; speed: number }

const toGoal = (view: ViewerView, speed = 5): Goal => ({
  orbit: new Spherical(view.distance, radians(view.polar), radians(view.azimuth)),
  target: new Vector3(...(view.target ?? DEFAULT_TARGET)),
  speed,
})

type Props = {
  ref: Ref<ViewerHandle>
  startView: ViewerView
  /** Plays the small opening turn that shows the product can move. */
  intro: boolean
  spinning: boolean
  /** Jumps instead of gliding, for people who asked for less motion. */
  instant: boolean
  onInteract: () => void
}

export function CameraRig({ ref, startView, intro, spinning, instant, onInteract }: Props) {
  const get = useThree((state) => state.get)
  const size = useThree((state) => state.size)
  const invalidate = useThree((state) => state.invalidate)
  const orbit = useRef(new Spherical())
  const target = useRef(new Vector3(...DEFAULT_TARGET))
  /** Camera moves still to make, in order. Empty when the scene is at rest. */
  const goals = useRef<Goal[]>([toGoal(startView, Infinity)])
  const dragging = useRef(false)
  const controls = useThree((state) => state.controls) as { target: Vector3 } | null

  useEffect(() => {
    const { camera } = get()
    if (!(camera instanceof PerspectiveCamera)) return
    camera.fov = fitFov(size.width / size.height)
    camera.updateProjectionMatrix()
    invalidate()
  }, [get, size, invalidate])

  useEffect(() => {
    if (!intro || instant) return
    const home = toGoal(startView, 2.4)
    const turned = toGoal(startView, 2.4)
    turned.orbit.theta += radians(28)
    goals.current = [turned, home]
    invalidate()
  }, [intro, instant, startView, invalidate])

  useEffect(() => {
    if (spinning) invalidate()
  }, [spinning, invalidate])

  useImperativeHandle(ref, () => {
    /** Builds on a move that is still under way, so quick presses add up. */
    const change = (edit: (orbit: Spherical) => void) => {
      const last = goals.current.at(-1)
      const next = last?.orbit.clone() ?? orbit.current.clone()
      edit(next)
      goals.current = [{ orbit: next, target: last?.target ?? target.current.clone(), speed: 7 }]
      invalidate()
    }
    return {
      goTo: (view) => {
        const goal = toGoal(view)
        goal.orbit.theta = nearestAngle(orbit.current.theta, goal.orbit.theta)
        goals.current = [goal]
        invalidate()
      },
      rotateBy: (degrees) => change((next) => (next.theta += radians(degrees))),
      zoomBy: (factor) =>
        change((next) => (next.radius = clamp(next.radius * factor, MIN_DISTANCE, MAX_DISTANCE))),
    }
  }, [invalidate])

  useFrame((state, delta) => {
    // After a rest the first delta covers the whole pause. Don't jump ahead.
    const seconds = Math.min(delta, 1 / 20)
    const now = orbit.current
    target.current.copy(controls?.target ?? target.current)
    // three.js measures angles from -180 to 180. Continue past that smoothly.
    const theta = now.theta
    now.setFromVector3(state.camera.position.clone().sub(target.current))
    now.theta = nearestAngle(theta, now.theta)

    const goal = goals.current[0]
    if (goal) {
      const speed = instant ? Infinity : goal.speed
      const move = (from: number, to: number) =>
        Number.isFinite(speed) ? damp(from, to, speed, seconds) : to
      now.radius = move(now.radius, goal.orbit.radius)
      now.phi = move(now.phi, goal.orbit.phi)
      now.theta = move(now.theta, goal.orbit.theta)
      target.current.set(
        move(target.current.x, goal.target.x),
        move(target.current.y, goal.target.y),
        move(target.current.z, goal.target.z),
      )
      const left =
        Math.abs(now.theta - goal.orbit.theta) +
        Math.abs(now.phi - goal.orbit.phi) +
        Math.abs(now.radius - goal.orbit.radius) +
        target.current.distanceTo(goal.target)
      // Turn around early in the opening move, so it flows instead of stopping.
      if (left < (goals.current.length > 1 ? 0.08 : 0.0005)) goals.current.shift()
    } else if (spinning && !dragging.current) {
      now.theta += seconds * 0.45
    } else {
      return
    }

    state.camera.position.setFromSpherical(now).add(target.current)
    state.camera.lookAt(target.current)
    controls?.target.copy(target.current)
    // Ask for one more frame only while something is still moving.
    if (goals.current.length > 0 || spinning) state.invalidate()
  })

  return (
    <OrbitControls
      makeDefault
      enableDamping
      dampingFactor={0.09}
      rotateSpeed={0.85}
      enablePan={false}
      // The wheel belongs to the page. Pinching and the buttons still zoom.
      enableZoom={false}
      minPolarAngle={MIN_POLAR}
      maxPolarAngle={MAX_POLAR}
      minDistance={MIN_DISTANCE}
      maxDistance={MAX_DISTANCE}
      onStart={() => {
        dragging.current = true
        goals.current = []
        onInteract()
      }}
      onEnd={() => {
        dragging.current = false
        invalidate()
      }}
    />
  )
}
