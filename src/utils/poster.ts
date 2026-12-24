/** Posters and the 3D camera share this shape, so one can fade into the other. */
export const POSTER_WIDTH = 1800
export const POSTER_HEIGHT = 1200
export const POSTER_ASPECT = POSTER_WIDTH / POSTER_HEIGHT
export const POSTER_SIZES = [640, 1200, 1800] as const

export function posterSrcSet(folder: string, name: string, format: 'avif' | 'webp') {
  return POSTER_SIZES.map((width) => `${folder}/${name}-${width}.${format} ${width}w`).join(', ')
}
