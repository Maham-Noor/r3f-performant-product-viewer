import type { ViewerProduct, ViewerVariant, ViewerView } from '@/types/viewer'

const base = import.meta.env.BASE_URL

/** A piece of jewellery: a viewer product with a story. */
export type Piece = ViewerProduct & {
  kind: string
  meaning: string
  /** Demonstration data. Nothing here is for sale. */
  price: string
}

const views: Record<string, string> = {
  front: 'seen from the front',
  top: 'seen from above',
  side: 'seen from the side',
  close: 'in close-up',
}

const describe = (name: string, kind: string) => (variant: ViewerVariant, view: ViewerView) =>
  `${name}, ${kind} with ${variant.label.toLowerCase()} and diamonds, ${views[view.id] ?? view.label.toLowerCase()}.`

export const braise: Piece = {
  id: 'braise',
  name: 'Braise',
  kind: 'a cocktail ring',
  meaning: 'Ember',
  price: '$48,000',
  model: { url: `${base}models/braise.glb`, bytes: 194_196 },
  rests: 'nowhere',
  room: '#7d1838',
  variants: [
    { id: 'ruby', label: 'Ruby', gltfName: 'ruby' },
    { id: 'morganite', label: 'Morganite', gltfName: 'morganite' },
    { id: 'sapphire', label: 'Sapphire', gltfName: 'sapphire' },
  ],
  views: [
    { id: 'front', label: 'Front', azimuth: 24, polar: 42, distance: 5.6, target: [0, 0.05, 0] },
    { id: 'top', label: 'Top', azimuth: 0, polar: 9, distance: 5.2, target: [0, 0.3, 0] },
    { id: 'side', label: 'Side', azimuth: 90, polar: 82, distance: 5.8 },
    { id: 'close', label: 'Stone', azimuth: -28, polar: 36, distance: 2.7, target: [0, 0.62, 0] },
  ],
  posters: `${base}images/braise`,
  describe: describe('Braise', 'a cocktail ring'),
}

export const seve: Piece = {
  id: 'seve',
  name: 'Sève',
  kind: 'a bib necklace',
  meaning: 'Sap',
  price: '$126,000',
  model: { url: `${base}models/seve.glb`, bytes: 212_264 },
  rests: 'nowhere',
  room: '#0f6a50',
  variants: [
    { id: 'emerald', label: 'Emerald', gltfName: 'emerald' },
    { id: 'aquamarine', label: 'Aquamarine', gltfName: 'aquamarine' },
    { id: 'ruby', label: 'Ruby', gltfName: 'ruby' },
  ],
  views: [
    { id: 'front', label: 'Front', azimuth: 0, polar: 78, distance: 5.6 },
    { id: 'top', label: 'Above', azimuth: 16, polar: 40, distance: 5.6 },
    { id: 'side', label: 'Side', azimuth: 58, polar: 80, distance: 5.6 },
    { id: 'close', label: 'Stone', azimuth: 14, polar: 80, distance: 2.5, target: [0, -0.6, 0.62] },
  ],
  posters: `${base}images/seve`,
  describe: describe('Sève', 'a bib necklace'),
}

export const onde: Piece = {
  id: 'onde',
  name: 'Onde',
  kind: 'a bracelet',
  meaning: 'Wave',
  price: '$82,000',
  model: { url: `${base}models/onde.glb`, bytes: 364_632 },
  rests: 'nowhere',
  room: '#23419c',
  variants: [
    { id: 'sapphire', label: 'Sapphire', gltfName: 'sapphire' },
    { id: 'amethyst', label: 'Amethyst', gltfName: 'amethyst' },
    { id: 'emerald', label: 'Emerald', gltfName: 'emerald' },
  ],
  views: [
    { id: 'front', label: 'Front', azimuth: 15, polar: 66, distance: 5.4 },
    { id: 'top', label: 'Top', azimuth: 0, polar: 14, distance: 5.6 },
    { id: 'side', label: 'Side', azimuth: 90, polar: 84, distance: 5.4 },
    { id: 'close', label: 'Stone', azimuth: 15, polar: 82, distance: 2.6, target: [0.24, 0, 0.78] },
  ],
  posters: `${base}images/onde`,
  describe: describe('Onde', 'a bracelet'),
}

export const collection = [braise, seve, onde] as const
