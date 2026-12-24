import { lazy, Suspense, useCallback, useRef, useState } from 'react'
import { useDeviceCapability } from '@/hooks/useDeviceCapability'
import { useReducedMotion } from '@/hooks/useMediaQuery'
import { usePageSettled } from '@/hooks/usePageSettled'
import { useViewerVisibility } from '@/hooks/useViewerVisibility'
import type { ViewerHandle, ViewerProduct, ViewerView } from '@/types/viewer'
import { resolveViewerMode, type PhotoReason, type ViewerChoice } from '@/utils/viewerMode'
import { ErrorFallback } from './ErrorFallback'
import { LoadingState } from './LoadingState'
import styles from './viewer.module.css'
import { ViewerControls } from './ViewerControls'
import { ViewerErrorBoundary } from './ViewerErrorBoundary'
import { ViewerFallback } from './ViewerFallback'

const loadCanvas = () => lazy(() => import('./ViewerCanvas'))

/** Says why there are photos, where that isn't obvious. */
const notes: Partial<Record<PhotoReason, string>> = {
  unsupported: 'This browser can’t show 3D, so here are photos from every side.',
  'reduced-motion': 'Your device asks for less motion, so 3D waits until you open it.',
  'save-data': 'Data saver is on, so 3D waits until you open it.',
  'low-power': 'Photos keep this device fast. 3D is there if you want it.',
}

type Props = {
  product: ViewerProduct
  variantId: string
  /** `3d` or `photos` skips the automatic choice, for tests and audits. */
  initialChoice?: ViewerChoice
  /** How wide the photo appears, as in `<img sizes>`. */
  photoSizes?: string
  className?: string
}

/**
 * Shows a product in 3D when the device is up to it, and in photos otherwise.
 * Imports no 3D code itself: that arrives later, and only if it will be used.
 */
export function ProductViewer(props: Props) {
  const { product, variantId, initialChoice = 'auto', photoSizes, className } = props
  const home = product.views[0]
  const variant = product.variants.find(({ id }) => id === variantId) ?? product.variants[0]!

  const { ref, visible, seen } = useViewerVisibility<HTMLDivElement>()
  const settled = usePageSettled()
  const reducedMotion = useReducedMotion()
  const capability = useDeviceCapability(seen && settled)

  const [choice, setChoice] = useState(initialChoice)
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const [spinning, setSpinning] = useState(false)
  const [viewId, setViewId] = useState<string | null>(home.id)
  /** The angle in the photo, and where the 3D camera starts. */
  const [photoView, setPhotoView] = useState<ViewerView>(home)
  // A new one for every attempt: a failed lazy import would stay failed.
  const [Canvas, setCanvas] = useState(loadCanvas)
  const handle = useRef<ViewerHandle>(null)
  const [firstVariantId] = useState(variant.id)

  const mode = resolveViewerMode({ choice, capability, reducedMotion, failed })
  const in3d = mode.show === '3d'
  const live = in3d && ready
  const quality = capability?.quality ?? 'low'
  const file = product.model

  const handleReady = useCallback(() => setReady(true), [])
  const handleInteract = useCallback(() => setViewId(null), [])
  const handleError = useCallback((error: Error) => {
    console.warn('The 3D view is unavailable, showing photos instead.', error)
    setFailed(true)
    setReady(false)
    setSpinning(false)
    setViewId((current) => current ?? home.id)
  }, [home.id])

  const open3d = () => {
    if (failed) setCanvas(loadCanvas)
    setFailed(false)
    setReady(false)
    setChoice('3d')
  }
  const showPhotos = () => {
    setChoice('photos')
    setReady(false)
    setSpinning(false)
    const current = product.views.find(({ id }) => id === viewId) ?? home
    setPhotoView(current)
    setViewId(current.id)
  }
  const selectView = (view: ViewerView) => {
    setSpinning(false)
    setViewId(view.id)
    if (live) handle.current?.goTo(view)
    else setPhotoView(view)
  }

  return (
    <div ref={ref} className={`${styles.viewer} ${className ?? ''}`} data-mode={live ? '3d' : 'photos'}>
      <div className={styles.stage}>
        <div
          className={styles.photo}
          data-hidden={live || undefined}
          data-changed={photoView !== home || variant.id !== firstVariantId || undefined}
          aria-hidden={live || undefined}
        >
          <ViewerFallback
            key={variant.id + photoView.id}
            product={product}
            variant={variant}
            view={photoView}
            sizes={photoSizes}
            priority
          />
        </div>
        {live && <p className="visually-hidden">{product.describe(variant, home)} Shown in 3D.</p>}
        {in3d && (
          <ViewerErrorBoundary key={String(failed)} onError={handleError}>
            <Suspense fallback={null}>
              <div className={styles.canvas} data-ready={ready || undefined}>
                <Canvas
                  handle={handle}
                  file={file}
                  rests={product.rests}
                  room={product.room}
                  variant={variant.gltfName}
                  startView={photoView}
                  quality={quality}
                  active={visible}
                  spinning={spinning}
                  reducedMotion={reducedMotion}
                  onReady={handleReady}
                  onError={handleError}
                  onInteract={handleInteract}
                />
              </div>
            </Suspense>
          </ViewerErrorBoundary>
        )}
      </div>

      <div className={styles.message}>
        {live ? (
          <p className={styles.hint}>
            <span className={styles.forMouse}>Drag to turn it</span>
            <span className={styles.forTouch}>Swipe sideways to turn, pinch to zoom</span>
          </p>
        ) : in3d ? (
          <LoadingState url={file.url} />
        ) : mode.reason === 'failed' ? (
          <ErrorFallback onRetry={open3d} />
        ) : (
          notes[mode.reason] && <p>{notes[mode.reason]}</p>
        )}
      </div>

      <ViewerControls
        views={product.views}
        viewId={viewId}
        onView={selectView}
        live={live}
        pending={in3d ? !ready : mode.reason === 'waiting'}
        canOpen3d={!in3d && mode.canOpen3d && mode.reason !== 'failed'}
        onOpen3d={open3d}
        onShowPhotos={showPhotos}
        spinning={spinning}
        onSpin={() => {
          setSpinning((on) => !on)
          setViewId(null)
        }}
        onRotate={(degrees) => {
          setViewId(null)
          handle.current?.rotateBy(degrees)
        }}
        onZoom={(factor) => handle.current?.zoomBy(factor)}
        onReset={() => selectView(home)}
      />
    </div>
  )
}
