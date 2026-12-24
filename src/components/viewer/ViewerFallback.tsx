import type { ViewerProduct, ViewerVariant, ViewerView } from '@/types/viewer'
import { POSTER_HEIGHT, POSTER_WIDTH, posterSrcSet } from '@/utils/poster'

type Props = {
  product: ViewerProduct
  variant: ViewerVariant
  view: ViewerView
  sizes?: string
  /** The opening photo is the page's largest element: fetch it first. */
  priority?: boolean
  className?: string
}

/**
 * A photo of the product, rendered in advance from the same model, camera and
 * lights as the 3D scene. It is what everyone sees first, and all that some
 * visitors need. Knows nothing about WebGL.
 */
export function ViewerFallback({ product, variant, view, sizes = '100vw', priority, className }: Props) {
  const name = `${variant.id}-${view.id}`
  return (
    <picture>
      <source type="image/avif" srcSet={posterSrcSet(product.posters, name, 'avif')} sizes={sizes} />
      <img
        className={className}
        src={`${product.posters}/${name}-1200.webp`}
        srcSet={posterSrcSet(product.posters, name, 'webp')}
        sizes={sizes}
        width={POSTER_WIDTH}
        height={POSTER_HEIGHT}
        alt={product.describe(variant, view)}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        draggable={false}
      />
    </picture>
  )
}
