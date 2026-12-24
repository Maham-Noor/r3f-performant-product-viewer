// Goldsmith's tools: wires of changing thickness, claws and beads.
import { CatmullRomCurve3, SphereGeometry, Vector3 } from 'three'

export const v = (x, y, z) => new Vector3(x, y, z)

/** Collects smooth, indexed triangles from many parts into one mesh. */
export class Metal {
  positions = []
  normals = []
  indices = []

  add(positions, normals, indices) {
    const start = this.positions.length / 3
    this.positions.push(...positions)
    this.normals.push(...normals)
    for (const index of indices) this.indices.push(start + index)
  }

  /**
   * A wire along `points`. `size(t)` gives half its width and height, and `up(t)`
   * which way its height points. Round by default, or flatter with a `square` one.
   */
  wire(points, { size, closed = false, segments = 64, sides = 12, up = () => v(0, 0, 1), square = 2 }) {
    const curve = new CatmullRomCurve3(points, closed, 'centripetal')
    const rows = closed ? segments : segments + 1
    const positions = []
    const normals = []
    const indices = []
    for (let row = 0; row < rows; row += 1) {
      const t = row / segments
      const center = curve.getPoint(t)
      const forward = curve.getTangent(t)
      const side = forward.clone().cross(up(t)).normalize()
      const top = side.clone().cross(forward).normalize()
      const [width, height] = [size(t)].flat().length === 2 ? size(t) : [size(t), size(t)]
      for (let i = 0; i < sides; i += 1) {
        const angle = (i / sides) * Math.PI * 2
        const soften = (value, power) => Math.sign(value) * Math.abs(value) ** power
        const x = soften(Math.cos(angle), 2 / square)
        const y = soften(Math.sin(angle), 2 / square)
        const point = center.clone().addScaledVector(side, x * width).addScaledVector(top, y * height)
        const normal = side
          .clone()
          .multiplyScalar(soften(Math.cos(angle), 2 - 2 / square) / width)
          .addScaledVector(top, soften(Math.sin(angle), 2 - 2 / square) / height)
          .normalize()
        positions.push(point.x, point.y, point.z)
        normals.push(normal.x, normal.y, normal.z)
      }
    }
    for (let row = 0; row < segments; row += 1) {
      for (let i = 0; i < sides; i += 1) {
        const next = (row + 1) % rows
        const a = row * sides + i
        const b = row * sides + ((i + 1) % sides)
        const c = next * sides + i
        const d = next * sides + ((i + 1) % sides)
        indices.push(a, b, c, b, d, c)
      }
    }
    this.add(positions, normals, indices)
  }

  bead(center, radius, detail = 12) {
    const sphere = new SphereGeometry(radius, detail, Math.ceil(detail * 0.7)).translate(center.x, center.y, center.z)
    this.add(sphere.attributes.position.array, sphere.attributes.normal.array, sphere.index.array)
  }

  /** A claw: a wire that thins toward its rounded tip. */
  claw(points, radius) {
    this.wire(points, { size: (t) => radius * (1 - 0.35 * t), segments: 14, sides: 8 })
    this.bead(points.at(-1), radius * 0.78, 10)
  }
}

/** The tiny cup and four claws that hold every small round stone. Radius 1. */
export function seat() {
  const metal = new Metal()
  const ring = (radius, height) =>
    Array.from({ length: 16 }, (_, i) => {
      const angle = (i / 16) * Math.PI * 2
      return v(Math.cos(angle) * radius, height, Math.sin(angle) * radius)
    })
  metal.wire(ring(0.93, -0.16), { closed: true, size: () => [0.09, 0.13], segments: 24, sides: 6, up: () => v(0, 1, 0) })
  metal.wire(ring(0.6, -0.62), { closed: true, size: () => 0.09, segments: 16, sides: 5, up: () => v(0, 1, 0) })
  for (let i = 0; i < 4; i += 1) {
    const angle = ((i + 0.5) / 4) * Math.PI * 2
    const at = (radius, height) => v(Math.cos(angle) * radius, height, Math.sin(angle) * radius)
    metal.wire([at(0.62, -0.62), at(1.0, -0.1), at(1.02, 0.08), at(0.86, 0.17)], {
      size: (t) => 0.13 - 0.03 * t,
      segments: 7,
      sides: 6,
      up: () => at(1, 0),
    })
    metal.bead(at(0.86, 0.17), 0.11, 7)
  }
  return metal
}
