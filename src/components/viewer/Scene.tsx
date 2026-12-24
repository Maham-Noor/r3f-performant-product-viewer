import { useFrame, useThree } from '@react-three/fiber'
import { Suspense, useCallback, useEffect, useRef, useState, type Ref } from 'react'
import { Torch } from '@/components/jewel/Torch'
import { useJewelLight } from '@/components/jewel/useJewelLight'
import type { ModelFile, ViewerHandle, ViewerProduct, ViewerView } from '@/types/viewer'
import { prepareScene } from '@/services/prepareScene'
import type { QualitySettings } from '@/utils/quality'
import { AdaptiveQuality } from './AdaptiveQuality'
import { CameraRig } from './CameraRig'
import { Model } from './Model'
import { Studio } from './Studio'

type Props = {
  handle: Ref<ViewerHandle>
  file: ModelFile
  rests: ViewerProduct['rests']
  room: string
  variant: string
  startView: ViewerView
  quality: QualitySettings
  intro: boolean
  spinning: boolean
  instant: boolean
  /** Shaders are compiled and textures uploaded: drawing can start. */
  prepared: boolean
  onPrepared: () => void
  onReady: () => void
  onInteract: () => void
}

export function Scene(props: Props) {
  const { handle, file, variant, startView, quality, intro, spinning, instant } = props
  const light = useJewelLight()
  const [dressed, setDressed] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const { prepared, onPrepared, onReady } = props

  const handleVariantReady = useCallback(() => setDressed(true), [])
  const handlePainted = useCallback(() => {
    setRevealed(true)
    onReady()
  }, [onReady])

  return (
    <>
      <CameraRig
        ref={handle}
        startView={startView}
        intro={intro && revealed}
        spinning={spinning}
        instant={instant}
        onInteract={props.onInteract}
      />
      <Suspense fallback={null}>
        <Model
          file={file}
          variant={variant}
          rests={props.rests}
          quality={quality}
          light={light}
          onVariantReady={handleVariantReady}
        />
        {/* Inside Suspense: these are drawn once, so the product must be there. */}
        <Studio quality={quality} floor={props.rests === 'floor'} />
        <Torch light={light} room={props.room} still={instant} />
        {dressed && !prepared && <Prepare onPrepared={onPrepared} />}
        {prepared && <FirstPaint onPainted={handlePainted} />}
      </Suspense>
      <AdaptiveQuality />
    </>
  )
}

/** Runs while the canvas is still paused and the photo is still showing. */
function Prepare({ onPrepared }: { onPrepared: () => void }) {
  const get = useThree((state) => state.get)

  useEffect(() => {
    let current = true
    const { gl, scene, camera } = get()
    void prepareScene(gl, scene, camera).then(() => {
      if (current) onPrepared()
    })
    return () => {
      current = false
    }
  }, [get, onPrepared])

  return null
}

/** Reports back once the finished scene is on screen, so the photo can fade. */
function FirstPaint({ onPainted }: { onPainted: () => void }) {
  const invalidate = useThree((state) => state.invalidate)
  const frames = useRef(0)

  // Drawing on demand means nobody draws until asked, and mounting isn't asking.
  useEffect(() => invalidate(), [invalidate])

  useFrame(({ gl }) => {
    if (frames.current > 3) return
    frames.current += 1
    // Nothing that casts a shadow ever moves, so the shadow is drawn once too.
    if (frames.current === 1) {
      gl.shadowMap.autoUpdate = false
      gl.shadowMap.needsUpdate = true
    }
    if (frames.current === 3) onPainted()
    invalidate()
  })

  return null
}
