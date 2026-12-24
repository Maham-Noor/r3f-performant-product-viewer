import { LazyMotion } from 'motion/react'
import { CollectionPage } from './pages/CollectionPage'
import type { ViewerChoice } from './utils/viewerMode'

// The animation engine arrives after the page, in a file of its own.
const loadFeatures = () => import('./utils/motionFeatures').then((module) => module.default)

export function App({ viewer }: { viewer?: ViewerChoice }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <CollectionPage viewer={viewer} />
    </LazyMotion>
  )
}
