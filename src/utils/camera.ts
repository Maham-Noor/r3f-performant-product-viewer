import { POSTER_ASPECT } from './poster'

/** Vertical field of view of the posters, in degrees. A long lens, like product photos. */
export const BASE_FOV = 24

const toRadians = Math.PI / 180

/**
 * Keeps the product framed the way `object-fit: contain` frames the poster.
 * A stage narrower than the poster gets a taller view, so the width still fits.
 */
export function fitFov(aspect: number, fov = BASE_FOV, posterAspect = POSTER_ASPECT) {
  if (aspect >= posterAspect) return fov
  const half = Math.tan((fov * toRadians) / 2) * (posterAspect / aspect)
  return (2 * Math.atan(half)) / toRadians
}

/** The angle equal to `to` that is the shortest turn away from `from`, in radians. */
export function nearestAngle(from: number, to: number) {
  const turn = Math.PI * 2
  const delta = (((to - from) % turn) + turn * 1.5) % turn
  return from + delta - Math.PI
}

/** Moves toward a goal at the same speed on 60 Hz and 120 Hz screens. */
export function damp(from: number, to: number, lambda: number, seconds: number) {
  return to + (from - to) * Math.exp(-lambda * seconds)
}

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))
