// Everything in this file and below it needs three.js. ProductViewer loads it
// with React.lazy, so never import it directly from the page.
import { Canvas } from '@react-three/fiber'
import { lazy, Suspense, useCallback, useEffect, useState, type Ref } from 'react'
import { NeutralToneMapping, type WebGLRenderer } from 'three'
import { forgetModel } from '@/services/modelLoader'
import type { ModelFile, Quality, ViewerHandle, ViewerProduct, ViewerView } from '@/types/viewer'
import { BASE_FOV } from '@/utils/camera'
import { QUALITY } from '@/utils/quality'
import { Scene } from './Scene'
import { ViewerErrorBoundary } from './ViewerErrorBoundary'

// r3f-perf is a development tool: the condition removes it from the built site.
const DevPerf = import.meta.env.DEV ? lazy(() => import('./DevPerf')) : null

export type ViewerCanvasProps = {
  handle: Ref<ViewerHandle>
  file: ModelFile
  rests: ViewerProduct['rests']
  room: string
  variant: string
  startView: ViewerView
  quality: Quality
  /** False while scrolled out of view: nothing is drawn. */
  active: boolean
  spinning: boolean
  reducedMotion: boolean
  intro?: boolean
  onReady: () => void
  onError: (error: Error) => void
  onInteract: () => void
}

export default function ViewerCanvas(props: ViewerCanvasProps) {
  const settings = QUALITY[props.quality]
  const [renderer, setRenderer] = useState<WebGLRenderer | null>(null)
  const [prepared, setPrepared] = useState(false)
  const handlePrepared = useCallback(() => setPrepared(true), [])
  const { onError, file } = props

  // The graphics driver can take WebGL away at any time, for example when a
  // phone runs out of memory.
  useEffect(() => {
    const canvas = renderer?.domElement
    if (!canvas) return
    const handleLost = (event: Event) => {
      event.preventDefault()
      onError(new Error('The browser closed the WebGL context.'))
    }
    canvas.addEventListener('webglcontextlost', handleLost)
    return () => canvas.removeEventListener('webglcontextlost', handleLost)
  }, [renderer, onError])

  // Failed downloads are remembered. Forget them, so trying again really tries.
  const handleError = (error: Error) => {
    forgetModel(file.url)
    onError(error)
  }

  return (
    <ViewerErrorBoundary onError={handleError}>
    <Canvas
      dpr={[1, settings.maxDpr]}
      frameloop={props.active && prepared ? 'demand' : 'never'}
      shadows={settings.selfShadow > 0 ? 'percentage' : false}
      camera={{ fov: BASE_FOV, near: 0.1, far: 40, position: [0, 1, 5] }}
      gl={{
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
        // Made for product photos: keeps colours true where ACES would shift them.
        toneMapping: NeutralToneMapping,
      }}
      onCreated={({ gl }) => {
        // Asking for errors makes the browser wait for every shader.
        gl.debug.checkShaderErrors = import.meta.env.DEV
        setRenderer(gl)
      }}
      // The buttons below the stage do everything the mouse can.
      aria-hidden="true"
    >
      <Scene
        handle={props.handle}
        file={file}
        rests={props.rests}
        room={props.room}
        variant={props.variant}
        startView={props.startView}
        quality={settings}
        intro={props.intro ?? true}
        spinning={props.spinning && props.active}
        instant={props.reducedMotion}
        prepared={prepared}
        onPrepared={handlePrepared}
        onReady={props.onReady}
        onInteract={props.onInteract}
      />
      {DevPerf && (
        <Suspense fallback={null}>
          <DevPerf scene="viewer" />
        </Suspense>
      )}
    </Canvas>
    </ViewerErrorBoundary>
  )
}
