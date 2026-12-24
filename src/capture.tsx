// Development only: shows one angle of one piece with nothing around it, so
// scripts/render-posters.mjs can photograph it. Not part of the built site.
import { _roots } from '@react-three/fiber'
import { createRoot } from 'react-dom/client'
import ViewerCanvas from './components/viewer/ViewerCanvas'
import { collection } from './data/collection'

const params = new URLSearchParams(window.location.search)
const piece = collection.find(({ id }) => id === params.get('piece'))
const view = piece?.views.find(({ id }) => id === params.get('view'))
const variant = piece?.variants.find(({ id }) => id === params.get('variant'))
if (!piece || !view || !variant) throw new Error('Add ?piece=, ?variant= and ?view= to the address.')

createRoot(document.getElementById('root')!).render(
  <ViewerCanvas
    handle={null}
    file={piece.model}
    rests={piece.rests}
    room={piece.room}
    variant={variant.gltfName}
    startView={view}
    quality="high"
    active
    spinning={false}
    reducedMotion
    intro={false}
    onReady={() => document.body.setAttribute('data-ready', '')}
    onError={(error) => document.body.setAttribute('data-error', error.message)}
    onInteract={() => {}}
  />,
)

/** Draws at twice the size and scales down, which smooths every facet edge. */
async function photograph(width: number, height: number) {
  const canvas = document.querySelector('canvas')!
  const { gl, scene, camera, setDpr } = _roots.get(canvas)!.store.getState()
  setDpr((2 * width) / canvas.clientWidth)
  await new Promise((resolve) => setTimeout(resolve, 60))
  const photo = document.createElement('canvas')
  photo.width = width
  photo.height = height
  const context = photo.getContext('2d')!
  context.imageSmoothingQuality = 'high'
  // Copied in the same breath: the browser clears the canvas afterwards.
  gl.render(scene, camera)
  context.drawImage(canvas, 0, 0, width, height)
  return photo.toDataURL('image/png').split(',')[1]
}
Object.assign(window, { photograph })
