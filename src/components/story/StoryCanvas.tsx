// Everything in this file needs three.js. StoryStage loads it with React.lazy.
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Euler, MathUtils, NeutralToneMapping, Quaternion, Spherical, Vector3, type Group } from 'three'
import { createIris } from '@/components/jewel/iris'
import type { JewelLight } from '@/components/jewel/light'
import { Torch } from '@/components/jewel/Torch'
import { useJewelLight } from '@/components/jewel/useJewelLight'
import { AdaptiveQuality } from '@/components/viewer/AdaptiveQuality'
import { Model } from '@/components/viewer/Model'
import { Studio } from '@/components/viewer/Studio'
import { ViewerErrorBoundary } from '@/components/viewer/ViewerErrorBoundary'
import { braise, onde, seve, type Piece } from '@/data/collection'
import type { StoryClock } from '@/story/clock'
import { colourAt, HOLD, irisAt, poseAt, rooms, swayAt, type PieceId } from '@/story/timeline'
import type { Quality } from '@/types/viewer'
import { damp } from '@/utils/camera'
import { QUALITY, type QualitySettings } from '@/utils/quality'

// r3f-perf is a development tool: the condition removes it from the built site.
const DevPerf = import.meta.env.DEV ? lazy(() => import('@/components/viewer/DevPerf')) : null

const FOV = 30
const CAMERA_Z = 10
/** Half the height of what the camera sees, one unit away from it. */
const SPREAD = Math.tan(MathUtils.degToRad(FOV / 2))

export type StoryCanvasProps = {
  clock: StoryClock
  /** The chosen stone of every piece. */
  stones: Record<PieceId, string>
  quality: Quality
  active: boolean
  onReady: () => void
  onError: (error: Error) => void
}

export default function StoryCanvas({ clock, stones, quality, active, onReady, onError }: StoryCanvasProps) {
  // No shadows here: the pieces float, and the stones make their own contrast.
  const settings: QualitySettings = { ...QUALITY[quality], selfShadow: 0 }
  const [opened, setOpened] = useState(false)
  const handleOpened = useCallback(() => {
    setOpened(true)
    onReady()
  }, [onReady])

  return (
    <Canvas
      frameloop={active ? 'demand' : 'never'}
      dpr={[1, settings.maxDpr]}
      camera={{ fov: FOV, position: [0, 0, CAMERA_Z], near: 0.03, far: 80 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance', toneMapping: NeutralToneMapping }}
      onCreated={({ gl }) => {
        gl.debug.checkShaderErrors = import.meta.env.DEV
        gl.domElement.addEventListener('webglcontextlost', (event) => {
          event.preventDefault()
          onError(new Error('The graphics driver took WebGL away.'))
        })
      }}
    >
      <ViewerErrorBoundary onError={onError}>
        <Pieces clock={clock} stones={stones} settings={settings} opened={opened} onOpened={handleOpened} />
        <AdaptiveQuality />
        {DevPerf && (
          <Suspense fallback={null}>
            <DevPerf scene="story" />
          </Suspense>
        )}
      </ViewerErrorBoundary>
    </Canvas>
  )
}

type PiecesProps = Pick<StoryCanvasProps, 'clock' | 'stones'> & {
  settings: QualitySettings
  opened: boolean
  onOpened: () => void
}

function Pieces({ clock, stones, settings, opened, onOpened }: PiecesProps) {
  const light = useJewelLight()
  const invalidate = useThree((state) => state.invalidate)
  const [room, setRoom] = useState(() => colourAt(rooms, clock.now))
  // A page reloaded further down opens with the piece that belongs there.
  const [first] = useState<Piece>(() => (clock.now > 4.7 ? onde : clock.now > 2.7 ? seve : braise))

  useEffect(() => {
    let last = -1
    return clock.subscribe((t) => {
      setRoom(colourAt(rooms, t))
      // Nothing moves after this point, so leave the picture as it is and the
      // graphics chip to the vitrine that slides in.
      if (Math.min(last, t) < HOLD || clock.noticed) invalidate()
      last = t
    })
  }, [clock, invalidate])
  useEffect(() => {
    const wake = () => {
      clock.wake()
      invalidate()
    }
    window.addEventListener('pointermove', wake, { passive: true })
    return () => window.removeEventListener('pointermove', wake)
  }, [clock, invalidate])

  useFrame((_, delta) => {
    const turning = clock.advance(Math.min(delta, 1 / 20))
    if (turning || clock.liveliness() * swayAt(clock.now) > 0) invalidate()
  })

  const piece = (item: Piece, onReady?: () => void) => (
    <StoryPiece
      key={item.id}
      piece={item}
      variant={item.variants.find(({ id }) => id === stones[item.id as PieceId])!.gltfName}
      {...{ clock, light, settings, onReady }}
    />
  )

  return (
    <>
      <Suspense fallback={null}>
        <Studio quality={settings} floor={false} />
        <Torch light={light} room={room} />
        {piece(first, onOpened)}
      </Suspense>
      {/* One at a time, once the first is on screen: nobody is waiting for them. */}
      {opened &&
        [braise, seve, onde]
          .filter((item) => item !== first)
          .map((item) => (
            <Suspense key={item.id} fallback={null}>
              {piece(item)}
            </Suspense>
          ))}
    </>
  )
}

type StoryPieceProps = {
  piece: Piece
  variant: string
  clock: StoryClock
  light: JewelLight
  settings: QualitySettings
  onReady?: () => void
}

const eye = new Vector3()
const focus = new Vector3()
const ORIGIN = new Vector3()
const UP = new Vector3(0, 1, 0)

function StoryPiece({ piece, variant, clock, light, settings, onReady }: StoryPieceProps) {
  const group = useRef<Group>(null)
  const id = piece.id as PieceId
  const [iris] = useState(createIris)
  const [compiled, setCompiled] = useState(false)
  const notice = useRef(0)
  const get = useThree((state) => state.get)

  const handleDressed = useCallback(() => {
    const { gl, scene, camera } = get()
    void gl.compileAsync(scene, camera).then(() => {
      setCompiled(true)
      get().invalidate()
      onReady?.()
    })
  }, [get, onReady])

  useFrame(({ size, viewport, clock: time, camera }, delta) => {
    const object = group.current
    if (!object) return
    const pose = compiled ? poseAt(id, clock.now, size.height > size.width) : null
    object.visible = pose !== null
    if (!pose) return

    const seconds = Math.min(delta, 1 / 20)
    const goal = clock.noticed === id ? 1 : 0
    notice.current = damp(notice.current, goal, 5, seconds)
    if (Math.abs(notice.current - goal) > 0.002) get().invalidate()

    // Swings a little while someone is there, which is what makes stones flash.
    const life = (clock.liveliness() * swayAt(clock.now)) / Math.max(1, pose.size)
    const azimuth = pose.azimuth + clock.turn + Math.sin(time.elapsedTime * 0.9) * 7 * life + notice.current * 50
    const polar = pose.polar + Math.sin(time.elapsedTime * 0.63) * 3.5 * life

    // Turn the piece to the camera the way an orbiting camera would see it.
    eye.setFromSpherical(new Spherical(1, MathUtils.degToRad(MathUtils.clamp(polar, 0.5, 179)), MathUtils.degToRad(azimuth)))
    object.quaternion.setFromRotationMatrix(object.matrix.lookAt(eye, ORIGIN, UP)).invert()
    object.quaternion.premultiply(new Quaternion().setFromEuler(new Euler(0, 0, MathUtils.degToRad(pose.roll))))

    // How far away a piece of length 2 has to be to look `size` long.
    const shorter = Math.min(size.width, size.height) / size.height
    const grown = pose.size * (1 + notice.current * 0.12)
    const distance = 1 / (grown * shorter * SPREAD)
    const halfHeight = distance * SPREAD
    focus.fromArray(pose.focus).applyQuaternion(object.quaternion)
    object.position.set(
      pose.at[0] * halfHeight * (size.width / size.height) - focus.x,
      pose.at[1] * halfHeight - focus.y,
      camera.position.z - distance - focus.z,
    )
    // Up close a stone covers the whole screen, where every bounce is expensive.
    const { bounces } = settings
    Object.assign(light.uMostBounces, { value: pose.size > 5 ? 2 : pose.size > 3 ? Math.min(3, bounces) : bounces })
    iris.value.set(size.width * viewport.dpr, size.height * viewport.dpr, irisAt(id, clock.now), clock.now * 3)
  })

  return (
    <group ref={group} visible={false}>
      <Model
        file={piece.model}
        variant={variant}
        rests="nowhere"
        quality={settings}
        light={light}
        iris={iris}
        onVariantReady={compiled ? undefined : handleDressed}
      />
    </group>
  )
}
