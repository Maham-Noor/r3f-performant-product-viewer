// Where every jewel is at every point of the scroll. Plain numbers, no three.js,
// so it can be tested without a graphics card.
//
// `t` counts sections: 0 when the first one fills the screen, 1 for the second,
// and 1.5 halfway between the second and the third.
import { clamp } from '@/utils/camera'

export type PieceId = 'braise' | 'seve' | 'onde'

export type Pose = {
  /** Place on screen, from -1 (left, bottom) to 1 (right, top). */
  at: [x: number, y: number]
  /** Length of the piece compared with the shorter side of the screen. */
  size: number
  /** The side that faces the visitor, in the same degrees as the viewer's angles. */
  azimuth: number
  polar: number
  roll: number
  /** The part of the piece that sits at `at`. */
  focus: [x: number, y: number, z: number]
}

type Ease = 'both' | 'in' | 'out' | 'linear'
type Key = Partial<Pose> & {
  t: number
  /** Changes for screens taller than they are wide, where text goes below. */
  tall?: Partial<Pose>
  /** How the move toward this key speeds up and slows down. */
  ease?: Ease
}

const REST: Pose = { at: [0, 0], size: 0.7, azimuth: 0, polar: 70, roll: 0, focus: [0, 0, 0] }
const RUBY: Pose['focus'] = [0, 0.95, 0]
const DROP: Pose['focus'] = [0, -0.6, 0.62]
const MIDDLE: Pose['focus'] = [0, 0, 0]

/** When each piece is dived through, and the opening in it that shows the next. */
export const dives: Partial<Record<PieceId, [from: number, to: number]>> = {
  braise: [2.72, 2.97],
  seve: [4.72, 4.97],
}

/** From here on the three pieces stand still, and the vitrine slides over them. */
export const HOLD = 7.18

/** How much the pieces may sway: 1 normally, 0 once they have to stand still. */
export const swayAt = (t: number) => clamp((HOLD - t) / 0.08, 0, 1)

const keys: Record<PieceId, Key[]> = {
  braise: [
    { t: 0, at: [0, -0.5], size: 0.66, azimuth: 24, polar: 42, tall: { at: [0, 0], size: 0.98 } },
    { t: 1, at: [-0.4, -0.06], size: 0.76, azimuth: -52, polar: 62, roll: 14, tall: { at: [0, 0.27], size: 0.76 } },
    { t: 1.4, azimuth: -84, polar: 60, roll: 10, ease: 'linear' },
    { t: 2, at: [0.54, 0.02], size: 1.7, azimuth: -150, polar: 34, roll: -8, focus: RUBY, tall: { at: [0, 0.4], size: 1.6 } },
    { t: 2.45, size: 2.1, azimuth: -176, polar: 24, roll: -4, ease: 'linear' },
    { t: 2.72, at: [0, 0], size: 8.5, azimuth: -200, polar: 5, roll: 0, ease: 'in', tall: { at: [0, 0], size: 13 } },
    { t: 2.97, size: 15, azimuth: -214, ease: 'out', tall: { size: 21 } },
    // Back again for the family portrait.
    { t: 6.55, at: [-1.7, -0.1], size: 0.5, azimuth: 150, polar: 60, roll: -20, focus: MIDDLE, tall: { at: [-1.9, 0.6], size: 0.46 } },
    { t: 7, at: [-0.64, 0], size: 0.44, azimuth: 28, polar: 54, roll: -4, tall: { at: [-0.42, 0.38], size: 0.46 } },
    { t: HOLD, azimuth: 16, ease: 'out' },
    // Stays put. The vitrine slides over it.
    { t: 8 },
  ],
  seve: [
    { t: 2.7, at: [0, 0], size: 0.16, azimuth: -70, polar: 74, tall: { at: [0, 0] } },
    { t: 3, at: [0.42, 0.06], size: 0.8, azimuth: -18, polar: 74, ease: 'out', tall: { at: [0, 0.3], size: 0.9 } },
    { t: 3.4, azimuth: 8, polar: 78, ease: 'linear' },
    { t: 4, at: [-0.27, -0.08], size: 2.35, azimuth: 26, polar: 82, roll: 5, focus: DROP, tall: { at: [0, 0.27], size: 2.3 } },
    { t: 4.45, size: 2.6, azimuth: 12, polar: 84, roll: 2, ease: 'linear' },
    { t: 4.72, at: [0, 0], size: 15, azimuth: 0, polar: 84, roll: 0, ease: 'in', tall: { at: [0, 0], size: 17 } },
    { t: 4.97, size: 24, ease: 'out', tall: { size: 28 } },
    { t: 6.6, at: [0, 1.9], size: 0.7, azimuth: -60, polar: 72, focus: MIDDLE, tall: { at: [1.9, 0], size: 0.6 } },
    { t: 7, at: [0, 0.04], size: 0.5, azimuth: 0, polar: 76, tall: { at: [0.36, -0.1], size: 0.54 } },
    { t: HOLD, azimuth: 6, ease: 'out' },
    { t: 8 },
  ],
  onde: [
    { t: 4.7, at: [0, 0], size: 0.16, azimuth: 100, polar: 40, tall: { at: [0, 0] } },
    { t: 5, at: [0.42, 0], size: 0.86, azimuth: 15, polar: 64, roll: -10, ease: 'out', tall: { at: [0, 0.32], size: 0.86 } },
    { t: 5.38, azimuth: -6, polar: 58, ease: 'linear' },
    // Tips onto its edge and rolls across the screen like a wheel.
    { t: 5.55, at: [0.3, -0.12], azimuth: -40, polar: 32, roll: 0, size: 0.8, ease: 'in', tall: { at: [0.3, 0.3] } },
    { t: 5.88, at: [-0.4, -0.12], azimuth: 140, polar: 34, size: 0.9, ease: 'linear', tall: { at: [-0.1, 0.3] } },
    // Then lies down, so close that the stones pass by one after another.
    { t: 6.06, at: [-0.78, 0], azimuth: 195, polar: 74, size: 1.25, roll: 9, ease: 'out', tall: { at: [0, 0.36], size: 1.9 } },
    { t: 6.45, azimuth: 285, polar: 78, size: 1.3, ease: 'linear' },
    { t: 7, at: [0.64, 0], size: 0.44, azimuth: 375, polar: 62, roll: 6, tall: { at: [-0.4, -0.62], size: 0.46 } },
    { t: HOLD, azimuth: 390, ease: 'out' },
    { t: 8 },
  ],
}

/** Off stage: between the dive and the family portrait there is nothing to draw. */
const absent: Partial<Record<PieceId, [from: number, to: number]>> = { braise: [2.97, 6.55], seve: [4.97, 6.6] }

type Frame = { t: number; ease: Ease; pose: Pose }

/** Fills every key with what it leaves out: the key before it. */
function complete(list: Key[], isTall: boolean): Frame[] {
  let pose = REST
  return list.map(({ t, ease = 'both', tall, ...change }) => {
    pose = { ...pose, ...change, ...(isTall ? tall : undefined) }
    // On tall screens, a new place without a tall version keeps the old one.
    return { t, ease, pose }
  })
}

const frames = (isTall: boolean) =>
  Object.fromEntries(Object.entries(keys).map(([id, list]) => [id, complete(list, isTall)])) as Record<
    PieceId,
    Frame[]
  >
const wide = frames(false)
const tall = frames(true)

const curves: Record<Ease, (x: number) => number> = {
  both: (x) => x * x * (3 - 2 * x),
  in: (x) => x * x,
  out: (x) => 1 - (1 - x) * (1 - x),
  linear: (x) => x,
}
const mix = (a: number, b: number, x: number) => a + (b - a) * x

/** The pose of a piece, or null while it is off stage. */
export function poseAt(piece: PieceId, t: number, isTall = false): Pose | null {
  const list = (isTall ? tall : wide)[piece]
  const gap = absent[piece]
  if (t < list[0]!.t || t > list.at(-1)!.t || (gap && t > gap[0] && t < gap[1])) return null
  const next = Math.max(1, list.findIndex((frame) => frame.t >= t))
  const [from, to] = [list[next - 1]!, list[next]!]
  const x = curves[to.ease](clamp((t - from.t) / (to.t - from.t), 0, 1))
  const [a, b] = [from.pose, to.pose]
  return {
    at: [mix(a.at[0], b.at[0], x), mix(a.at[1], b.at[1], x)],
    // Growing by factors looks even; growing by amounts seems to brake.
    size: a.size * (b.size / a.size) ** x,
    azimuth: mix(a.azimuth, b.azimuth, x),
    polar: mix(a.polar, b.polar, x),
    roll: mix(a.roll, b.roll, x),
    focus: [mix(a.focus[0], b.focus[0], x), mix(a.focus[1], b.focus[1], x), mix(a.focus[2], b.focus[2], x)],
  }
}

/** How far the opening in a stone has grown: 0 is closed, 1 fills the screen. */
export function irisAt(piece: PieceId, t: number) {
  const dive = dives[piece]
  // Closed again by the time the piece returns for the family portrait.
  return dive && t < dive[1] + 1 ? curves.in(clamp((t - dive[0]) / (dive[1] - dive[0]), 0, 1)) : 0
}

type Colour = [r: number, g: number, b: number]
const parse = (hex: string): Colour => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Colour

export const grounds = { braise: '#3d0a1d', seve: '#053327', onde: '#0c1a4d', portrait: '#1a0d1f' }
export const rooms = { braise: '#7d1838', seve: '#0f6a50', onde: '#23419c', portrait: '#5a2c63' }

/** Colours change while a stone covers the whole screen, so nobody sees it happen. */
const changes: [from: number, to: number, name: keyof typeof grounds][] = [
  [2.58, 2.72, 'seve'],
  [4.58, 4.72, 'onde'],
  [6.45, 6.95, 'portrait'],
]

export function colourAt(palette: typeof grounds, t: number) {
  let colour = parse(palette.braise)
  for (const [from, to, name] of changes) {
    const x = clamp((t - from) / (to - from), 0, 1)
    const goal = parse(palette[name])
    colour = colour.map((channel, i) => mix(channel, goal[i]!, x)) as Colour
  }
  return `rgb(${colour.map(Math.round).join(' ')})`
}

/** Turns a scroll position into `t`, given where each section starts and ends. */
export function progressAt(scroll: number, edges: number[]) {
  const last = edges.length - 2
  if (last < 0 || scroll <= edges[0]!) return 0
  for (let i = 0; i <= last; i += 1) {
    if (scroll < edges[i + 1]!) return i + (scroll - edges[i]!) / (edges[i + 1]! - edges[i]!)
  }
  return last + 1
}
