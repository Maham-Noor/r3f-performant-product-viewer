// The three pieces. Sizes are relative: the viewer scales every piece to fit.
import { Matrix4, Quaternion, Vector3 } from 'three'
import { brilliant, circle, cushion, leafCut, navette, pear, singleCut, stepCut } from './cuts.mjs'
import { Metal, v } from './metal.mjs'

const TAU = Math.PI * 2
const mix = (a, b, t) => a + (b - a) * t
const clamp01 = (t) => Math.min(1, Math.max(0, t))

/** Places a stone: `up` is where its flat top faces, `along` where its length runs. */
function placed(position, up, along, scale) {
  const y = up.clone().normalize()
  const z = along.clone().cross(y).normalize()
  const x = y.clone().cross(z)
  return { position, rotation: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z)), scale }
}

/** Stones of one cut, with the small round ones each getting their own seat. */
class Setting {
  metal = new Metal()
  cuts = new Map()
  seats = []

  cut(name, geometry, stone) {
    this.cuts.set(name, { geometry, stone, instances: [] })
    return this
  }
  set(name, ...where) {
    const stone = placed(...where)
    this.cuts.get(name).instances.push(stone)
    if (name === 'round') this.seats.push(stone)
    return stone
  }
}

/** Walks a closed or open path in steps of equal length. */
function measure(path, samples = 1600) {
  const points = Array.from({ length: samples + 1 }, (_, i) => path(i / samples))
  const lengths = [0]
  for (let i = 1; i <= samples; i += 1) lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]))
  const total = lengths[samples]
  const at = (distance) => {
    const i = Math.min(samples - 1, Math.max(0, lengths.findIndex((length) => length >= distance) - 1))
    return (i + (distance - lengths[i]) / (lengths[i + 1] - lengths[i] || 1)) / samples
  }
  return { total, at }
}

/** Ember: an oval centre in a burst of diamond flames. */
export function ring() {
  const piece = new Setting()
    .cut('center', brilliant({ outline: cushion(1.2, 1), table: 0.54 }), 'colour')
    .cut('round', singleCut(), 'diamond')
    .cut('flame', leafCut(pear(1.75, 1), 12), 'diamond')
  const { metal } = piece
  const radius = 0.98
  const girdle = 1.44
  const size = 0.47

  // The band: slim under the finger, wider at the shoulders, rising to the head.
  const band = []
  for (let i = 0; i <= 28; i += 1) {
    const angle = Math.PI * (0.5 + 0.21) + (i / 28) * Math.PI * (2 - 0.42)
    band.push(v(Math.cos(angle) * radius, Math.sin(angle) * radius, 0))
  }
  band.unshift(v(-0.3, 1.0, 0))
  band.push(v(0.3, 1.0, 0))
  metal.wire(band, {
    segments: 160,
    sides: 20,
    square: 3,
    up: (t) => {
      const angle = Math.PI * 0.71 + t * Math.PI * 1.58
      return v(Math.cos(angle), Math.sin(angle), 0)
    },
    size: (t) => {
      const shoulder = Math.abs(t * 2 - 1) ** 2.2
      const edge = clamp01((1 - Math.abs(t * 2 - 1)) / 0.16)
      const end = edge * edge * (3 - 2 * edge)
      return [mix(0.085, 0.165, shoulder) * mix(0.55, 1, end), mix(0.05, 0.062, shoulder)]
    },
  })
  // Three rows of diamonds down each shoulder.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i += 1) {
      const angle = Math.PI / 2 + side * (0.72 + i * 0.088)
      const out = v(Math.cos(angle), Math.sin(angle), 0)
      const fade = 1 - i * 0.028
      for (const row of [-1, 0, 1]) {
        const at = out.clone().multiplyScalar(radius + 0.075).add(v(0, 0, row * 0.089 * fade))
        piece.set('round', at, out.clone().add(v(0, 0, row * 0.16)), v(0, 0, 1), 0.0405 * fade)
      }
    }
  }

  piece.set('center', v(0, girdle, 0), v(0, 1, 0), v(1, 0, 0), size)
  const oval = (angle, extra) => {
    const x = 1.2 * size
    const out = v(Math.cos(angle) / x, 0, Math.sin(angle) / size).normalize()
    return { at: v(Math.cos(angle) * x, girdle, Math.sin(angle) * size).addScaledVector(out, extra), out }
  }
  const rail = (extra, height, thickness) =>
    metal.wire(
      Array.from({ length: 40 }, (_, i) => oval((i / 40) * TAU, extra).at.setY(height)),
      { closed: true, size: () => thickness, segments: 96, sides: 8, up: () => v(0, 1, 0) },
    )
  rail(-0.2, 1.0, 0.032)
  rail(-0.05, 1.27, 0.024)
  rail(0.02, girdle - 0.03, 0.02)
  rail(0.22, girdle - 0.1, 0.022)
  for (let i = 0; i < 8; i += 1) {
    const angle = ((i + 0.5) / 8) * TAU
    const at = (extra, height) => oval(angle, extra).at.setY(height)
    metal.claw([at(-0.2, 1.0), at(-0.04, 1.24), at(0.025, girdle), at(-0.015, girdle + 0.07), at(-0.075, girdle + 0.115)], 0.03)
  }
  for (let i = 0; i < 24; i += 1) {
    const { at, out } = oval(((i + 0.5) / 24) * TAU, 0.11)
    piece.set('round', at.add(v(0, 0.01, 0)), v(0, 1, 0).addScaledVector(out, 0.22), v(-out.z, 0, out.x), 0.076)
  }
  // Two layers of flames, long ones low and short ones high.
  for (let i = 0; i < 24; i += 1) {
    const long = i % 2 === 0
    const { at, out } = oval((i / 24) * TAU, long ? 0.385 : 0.31)
    const droop = long ? 0.42 : 0.16
    const along = out.clone().add(v(0, -droop, 0)).normalize()
    const up = v(0, 1, 0).addScaledVector(out, droop)
    const scale = long ? 0.108 : 0.078
    at.y = girdle - (long ? 0.075 : 0.0)
    piece.set('flame', at, up, along, scale)
    const tip = at.clone().addScaledVector(along, scale * 1.72)
    const root = oval((i / 24) * TAU, 0.02).at.setY(girdle - 0.08)
    metal.wire([root, at.clone().add(v(0, -0.085, 0)), tip.clone().add(v(0, -0.012, 0))], { size: () => 0.015, segments: 10, sides: 6, up: () => v(0, 1, 0) })
    metal.bead(tip, 0.021, 9)
    const across = v(-out.z, 0, out.x)
    for (const side of [-1, 1]) {
      metal.bead(at.clone().addScaledVector(across, side * scale * 0.98).addScaledVector(along, -scale * 0.55).add(v(0, 0.012, 0)), 0.0145, 8)
    }
  }
  return piece
}

/** Sap: a climbing vine of diamond leaves, heavy with green drops. */
export function necklace() {
  const piece = new Setting()
    .cut('drop', brilliant({ outline: pear(1.5, 1), table: 0.5 }), 'colour')
    .cut('bud', leafCut(pear(1.5, 1), 12), 'colour')
    .cut('round', singleCut(), 'diamond')
    .cut('leaf', leafCut(navette(2.1, 1), 12), 'diamond')
  const { metal } = piece
  const path = (t) => {
    const angle = (t - 0.5) * TAU
    const dip = 0.4 * Math.exp(-((angle / 0.85) ** 2))
    return v(1.16 * Math.sin(angle), -0.4 * Math.cos(angle) - dip, 0.72 * Math.cos(angle))
  }
  const facing = (t) => {
    const angle = (t - 0.5) * TAU
    return v(Math.sin(angle) * 0.72, 0.3, Math.cos(angle) * 1.16).normalize()
  }
  const tangent = (t) => path(t + 0.0005).sub(path(t - 0.0005)).normalize()
  const { total, at } = measure(path)

  metal.wire(Array.from({ length: 90 }, (_, i) => path(i / 90).addScaledVector(facing(i / 90), -0.045)), {
    closed: true,
    segments: 260,
    sides: 7,
    size: () => 0.013,
    up: facing,
  })

  /** A smooth outline that hugs a pear, for frames and halos. */
  const pearFrame = (center, up, along, scale, extra) => {
    const across = along.clone().cross(up).normalize()
    return pear(1.5 + extra / scale, 1 + extra / scale)
      .filter((_, i) => i % 3 === 0)
      .map(([x, z]) => center.clone().addScaledVector(along, x * scale).addScaledVector(across, z * scale))
  }
  const hang = (from, scale, gap, name) => {
    const up = v(from.x * 0.35, 0.12, 1).normalize()
    const along = v(0, 1, 0).addScaledVector(up, -up.y).normalize()
    const center = from.clone().addScaledVector(along, -(gap + scale * 1.5))
    piece.set(name, center, up, along, scale)
    metal.wire(pearFrame(center.clone().addScaledVector(up, -0.01), up, along, scale, 0.012), { closed: true, segments: 56, sides: 7, size: () => [0.011, 0.02], up: () => up })
    metal.wire([from, center.clone().addScaledVector(along, scale * 1.55)], { segments: 4, sides: 6, size: () => 0.011, up: () => up })
    return { center, up, along }
  }

  // Round diamonds all the way around, larger toward the front.
  let distance = 0
  let index = 0
  while (distance < total / 2 - 0.02) {
    const near = 1 - distance / (total / 2)
    const size = mix(0.03, 0.062, near ** 1.4)
    for (const side of distance === 0 ? [1] : [-1, 1]) {
      const t = at(total / 2 + side * distance)
      const up = facing(t)
      const along = tangent(t)
      piece.set('round', path(t), up, along, size)

      // Leaves grow from every other stone, in pairs that shrink toward the back.
      if (index % 2 === 1 && distance < total * 0.33) {
        const grown = 1 - distance / (total * 0.36)
        for (const branch of [-1, 1]) {
          const across = up.clone().cross(along).normalize().multiplyScalar(branch)
          const lean = along.clone().multiplyScalar(-side * 0.75).add(across).normalize()
          const scale = mix(0.028, 0.055, grown) * (branch * side > 0 ? 1 : 0.86)
          const center = path(t).addScaledVector(lean, size + scale * 2.0).addScaledVector(up, -0.012)
          piece.set('leaf', center, up.clone().addScaledVector(lean, 0.22), lean, scale)
          metal.wire([path(t).addScaledVector(up, -0.035), center.clone().addScaledVector(up, -0.035), center.clone().addScaledVector(lean, scale * 2.05)], { segments: 8, sides: 6, size: () => 0.009, up: () => up })
          metal.bead(center.clone().addScaledVector(lean, scale * 2.12), 0.0125, 8)
          metal.bead(center.clone().addScaledVector(lean, -scale * 2.12), 0.0125, 8)
        }
      }
      if (index % 4 === 3 && distance < total * 0.26) {
        const grown = 1 - distance / (total * 0.3)
        hang(path(t).add(v(0, -0.1 - 0.05 * grown, 0.015)), mix(0.045, 0.092, grown), 0.05, 'bud')
        metal.wire([path(t), path(t).add(v(0, -0.1 - 0.05 * grown, 0.015))], { segments: 4, sides: 6, size: () => 0.011, up: () => up })
      }
    }
    const next = mix(0.03, 0.062, Math.max(0, near - 0.05) ** 1.4)
    distance += (size + next) * 1.06
    index += 1
  }

  // The great drop, in a halo of its own.
  const top = path(0.5)
  const main = hang(top.clone().add(v(0, -0.2, 0.03)), 0.215, 0.09, 'drop')
  metal.wire([top, top.clone().add(v(0, -0.2, 0.03))], { segments: 4, sides: 8, size: () => 0.014, up: () => v(0, 0, 1) })
  for (const lean of [-0.62, 0, 0.62]) {
    const along = v(Math.sin(lean), -Math.cos(lean), 0.05).normalize()
    piece.set('leaf', top.clone().addScaledVector(along, 0.19).add(v(0, 0, 0.035)), v(0, 0.1, 1), along, 0.056)
  }
  const outline = pearFrame(main.center, main.up, main.along, 0.215, 0.058)
  const halo = measure((t) => {
    const place = (t % 1) * outline.length
    const i = Math.floor(place)
    return outline[i % outline.length].clone().lerp(outline[(i + 1) % outline.length], place - i)
  })
  const haloPoint = (t) => {
    const place = (t % 1) * outline.length
    const i = Math.floor(place)
    return outline[i % outline.length].clone().lerp(outline[(i + 1) % outline.length], place - i)
  }
  const count = Math.round(halo.total / 0.079)
  for (let i = 0; i < count; i += 1) {
    const point = haloPoint(halo.at((i / count) * halo.total))
    piece.set('round', point, main.up.clone().addScaledVector(point.clone().sub(main.center), 0.5), main.along, 0.0365)
  }
  for (const [x, z] of pear(1.5, 1).filter((_, i) => i % 16 === 8)) {
    const across = main.along.clone().cross(main.up).normalize()
    const edge = (inside, height) =>
      main.center.clone().addScaledVector(main.along, x * 0.215 * inside).addScaledVector(across, z * 0.215 * inside).addScaledVector(main.up, height)
    metal.claw([edge(1.04, -0.05), edge(1.05, 0.01), edge(0.95, 0.045), edge(0.86, 0.058)], 0.014)
  }
  return piece
}

/** Wave: two lines of light that cross and part around step-cut stones. */
export function bracelet() {
  const piece = new Setting()
    .cut('step', stepCut(1.32, 1, 0.3), 'colour')
    .cut('round', singleCut(), 'diamond')
  const { metal } = piece
  const waves = 6
  const height = 0.205
  const loop = (t, y = 0, lift = 0) => {
    const angle = t * TAU
    const out = v(Math.cos(angle) / 1.12, 0, Math.sin(angle) / 0.96).normalize()
    return v(1.12 * Math.cos(angle), y, 0.96 * Math.sin(angle)).addScaledVector(out, lift)
  }
  const out = (t) => v(Math.cos(t * TAU) / 1.12, 0, Math.sin(t * TAU) / 0.96).normalize()
  const wave = (sign) => (t) => loop(t, sign * height * Math.sin(t * TAU * waves), 0)
  const crossings = Array.from({ length: waves * 2 }, (_, i) => i / (waves * 2))

  for (const sign of [-1, 1]) {
    const path = wave(sign)
    metal.wire(Array.from({ length: 144 }, (_, i) => path(i / 144).addScaledVector(out(i / 144), -0.052)), {
      closed: true,
      segments: 420,
      sides: 8,
      size: () => [0.034, 0.018],
      up: out,
    })
    const { total, at } = measure(path, 3000)
    const count = Math.round(total / 0.1)
    for (let i = 0; i < count; i += 1) {
      const t = at((i / count) * total)
      const away = Math.min(...crossings.map((c) => Math.abs(((t - c + 1.5) % 1) - 0.5))) * TAU
      if (away < 0.105) continue
      const along = path(t + 0.001).sub(path(t - 0.001)).normalize()
      piece.set('round', path(t), out(t).add(v(0, Math.sin(t * TAU * waves) * sign * 0.25, 0)), along, 0.0475)
    }
  }
  for (const t of crossings) {
    piece.set('round', loop(t, 0, 0.02), out(t), v(0, 1, 0), 0.084)
    const middle = t + 0.5 / (waves * 2)
    const up = out(middle)
    const along = loop(middle + 0.001).sub(loop(middle - 0.001)).normalize()
    const scale = 0.108
    const center = loop(middle, 0, 0.005)
    piece.set('step', center, up, along, scale)
    const corner = (x, y, lift) => center.clone().addScaledVector(along, x * scale).add(v(0, y * scale, 0)).addScaledVector(up, lift)
    const frame = [[1.4, 0.76], [1.08, 1.08], [-1.08, 1.08], [-1.4, 0.76], [-1.4, -0.76], [-1.08, -1.08], [1.08, -1.08], [1.4, -0.76]]
    metal.wire(frame.flatMap(([x, y], i) => {
      const [nx, ny] = frame[(i + 1) % frame.length]
      return [0.05, 0.5, 0.95].map((s) => corner(mix(x, nx, s), mix(y, ny, s), -0.022))
    }), { closed: true, segments: 96, sides: 7, size: () => [0.0105, 0.017], up: () => up })
    for (const [x, y] of [[1.24, 0.92], [-1.24, 0.92], [-1.24, -0.92], [1.24, -0.92]]) {
      metal.claw([corner(x * 1.04, y * 1.04, -0.05), corner(x * 1.03, y * 1.03, 0.012), corner(x * 0.88, y * 0.88, 0.037)], 0.0145)
    }
    for (const side of [-1, 1]) {
      metal.wire([corner(side * 1.4, 0, -0.03), loop(t + (side > 0 ? 1 : 0) / (waves * 2), 0, -0.05)], { segments: 5, sides: 7, size: () => 0.017, up: () => up })
    }
  }
  // Two smooth rails lie against the wrist.
  for (const y of [-0.055, 0.055]) {
    metal.wire(Array.from({ length: 72 }, (_, i) => loop(i / 72, y, -0.1)), { closed: true, segments: 180, sides: 10, size: () => [0.022, 0.014], up: out })
  }
  return piece
}

export { circle, Vector3 }
