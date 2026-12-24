// Gem cuts, built the way a cutter does: start with rough and grind away one
// flat face at a time. Each face is a plane, and what is left is the stone.
import { Vector3 } from 'three'

const rad = (degrees) => (degrees * Math.PI) / 180

/** How far an outline reaches in every direction. Works for any convex shape. */
const reach = (outline) => (angle) =>
  Math.max(...outline.map(([x, z]) => x * Math.cos(angle) + z * Math.sin(angle)))

const plane = (angle, tilt, up, distance, height) => {
  const slope = rad(tilt)
  const normal = new Vector3(
    Math.cos(angle) * Math.sin(slope),
    up * Math.cos(slope),
    Math.sin(angle) * Math.sin(slope),
  )
  // The face passes through the point `distance` out and `height` up.
  return { normal, offset: distance * Math.sin(slope) + height * up * Math.cos(slope) }
}

/** Cuts every plane's polygon with all the others. Returns flat, sharp faces. */
export function grind(planes) {
  const positions = []
  const normals = []
  for (const face of planes) {
    const { normal } = face
    const side = new Vector3(Math.abs(normal.y) < 0.9 ? 0 : 1, Math.abs(normal.y) < 0.9 ? 1 : 0, 0)
    const u = side.clone().cross(normal).normalize()
    const v = normal.clone().cross(u)
    const center = normal.clone().multiplyScalar(face.offset)
    let polygon = [[-9, -9], [9, -9], [9, 9], [-9, 9]].map(([a, b]) =>
      center.clone().addScaledVector(u, a).addScaledVector(v, b),
    )
    for (const other of planes) {
      if (other === face || polygon.length === 0) continue
      const next = []
      polygon.forEach((point, i) => {
        const following = polygon[(i + 1) % polygon.length]
        const a = other.normal.dot(point) - other.offset
        const b = other.normal.dot(following) - other.offset
        if (a <= 1e-9) next.push(point)
        if ((a < -1e-9 && b > 1e-9) || (a > 1e-9 && b < -1e-9)) {
          next.push(point.clone().lerp(following, a / (a - b)))
        }
      })
      polygon = next
    }
    for (let i = 1; i < polygon.length - 1; i += 1) {
      const triangle = [polygon[0], polygon[i], polygon[i + 1]]
      const area = triangle[1].clone().sub(triangle[0]).cross(triangle[2].clone().sub(triangle[0])).length()
      if (area < 1e-7) continue
      for (const point of triangle) {
        positions.push(point.x, point.y, point.z)
        normals.push(normal.x, normal.y, normal.z)
      }
    }
  }
  return { positions, normals }
}

const GIRDLE = 0.02

/** 57 facets: the round brilliant and its oval and pear-shaped cousins. */
export function brilliant({ outline, table = 0.56, crown = 34.5, pavilion = 40.75, mains = 8 }) {
  const extent = reach(outline)
  const height = GIRDLE + (1 - table) * Math.tan(rad(crown)) * Math.min(extent(0), extent(Math.PI / 2))
  const step = (Math.PI * 2) / mains
  const planes = [{ normal: new Vector3(0, 1, 0), offset: height }]
  for (let i = 0; i < mains; i += 1) {
    const kite = i * step
    planes.push(plane(kite, crown, 1, extent(kite), GIRDLE))
    planes.push(plane(kite, pavilion, -1, extent(kite), -GIRDLE))
    const star = kite + step / 2
    planes.push(plane(star, crown * 0.62, 1, extent(star) * table * Math.cos(step / 2), height))
    for (const half of [kite + step / 4, kite + (step * 3) / 4]) {
      planes.push(plane(half, crown + 6.5, 1, extent(half), GIRDLE))
      planes.push(plane(half, pavilion + 1.4, -1, extent(half), -GIRDLE))
    }
  }
  const sides = mains * 4
  for (let i = 0; i < sides; i += 1) {
    const angle = (i / sides) * Math.PI * 2
    planes.push(plane(angle, 90, 1, extent(angle), 0))
  }
  return grind(planes)
}

/** 17 facets. What real small diamonds have, since more would be too tiny to see. */
export function singleCut() {
  const planes = [{ normal: new Vector3(0, 1, 0), offset: 0.3 }]
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2
    planes.push(plane(angle, 35, 1, 1, 0.01), plane(angle, 41, -1, 1, -0.01))
  }
  return grind(planes)
}

/** Few facets, pointed at both ends (navette) or at one (pear). For leaves. */
export function leafCut(outline, facets = 10) {
  const extent = reach(outline)
  const planes = [{ normal: new Vector3(0, 1, 0), offset: 0.17 }]
  for (let i = 0; i < facets; i += 1) {
    const angle = ((i + 0.5) / facets) * Math.PI * 2
    planes.push(plane(angle, 36, 1, extent(angle), 0.01), plane(angle, 42, -1, extent(angle), -0.01))
  }
  return grind(planes)
}

/** Long parallel steps, like a hall of mirrors: the emerald cut. */
export function stepCut(halfLength, halfWidth, corner) {
  const outline = [
    [halfLength - corner, halfWidth], [halfLength, halfWidth - corner],
    [halfLength, corner - halfWidth], [halfLength - corner, -halfWidth],
    [corner - halfLength, -halfWidth], [-halfLength, corner - halfWidth],
    [-halfLength, halfWidth - corner], [corner - halfLength, halfWidth],
  ]
  const extent = reach(outline)
  const planes = []
  const steps = (up, slopes, inset) => {
    let height = GIRDLE
    slopes.forEach((slope, i) => {
      for (let side = 0; side < 8; side += 1) {
        const angle = (side / 8) * Math.PI * 2
        planes.push(plane(angle, slope, up, extent(angle) - inset * i, up * height))
      }
      height += inset * Math.tan(rad(slope))
    })
    return height
  }
  const top = steps(1, [50, 39, 28], 0.13)
  planes.push({ normal: new Vector3(0, 1, 0), offset: top })
  steps(-1, [58, 48, 38], 0.24)
  for (let side = 0; side < 8; side += 1) {
    const angle = (side / 8) * Math.PI * 2
    planes.push(plane(angle, 90, 1, extent(angle), 0))
  }
  return grind(planes)
}

const around = (count, point) =>
  Array.from({ length: count }, (_, i) => point((i / count) * Math.PI * 2))

export const circle = around(64, (t) => [Math.cos(t), Math.sin(t)])

/** Between an oval and a cushion: fuller at the shoulders. */
export const cushion = (length, width, fullness = 2.4) =>
  around(96, (t) => {
    const soften = (value) => Math.sign(value) * Math.abs(value) ** (2 / fullness)
    return [length * soften(Math.cos(t)), width * soften(Math.sin(t))]
  })

/** Round at one end, pointed toward +x at the other. */
export const pear = (length, width) =>
  around(96, (t) => {
    const taper = 1 - 0.5 * (0.5 + 0.5 * Math.cos(t)) ** 1.6
    return [length * Math.cos(t), width * 1.12 * Math.sin(t) * taper]
  })

export const navette = (length, width) => {
  const radius = (length ** 2 + width ** 2) / (2 * width)
  const half = Math.asin(length / radius)
  const arc = Array.from({ length: 33 }, (_, i) => -half + (i / 32) * 2 * half)
  return [1, -1].flatMap((side) =>
    arc.map((a) => [radius * Math.sin(a), side * (radius * Math.cos(a) - radius + width)]),
  )
}
