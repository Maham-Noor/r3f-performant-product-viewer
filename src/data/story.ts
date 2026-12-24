import type { PieceId } from '@/story/timeline'

/**
 * Demonstration copy. Isaure, its jewels and their prices are made up. Counts
 * of stones and facets are real: they come from the models themselves
 * (scripts/jewels/pieces.mjs).
 */
export const brand = 'Isaure'
export const opening = 'Three jewels drawn from fire, leaf and water. Scroll to travel through them.'

export type Chapter = {
  id: PieceId
  text: string
  closer: { title: string; text: string }
}

export const chapters: Chapter[] = [
  {
    id: 'braise',
    text: 'Braise is the French word for ember. A single stone burns at the centre of this ring, and twenty-four diamond flames lean away from its heat.',
    closer: {
      title: 'You hold the lamp',
      text: 'Move across the stone. Light goes in, bounces between fifty-seven facets, and comes back to you as fire.',
    },
  },
  {
    id: 'seve',
    text: 'Sève is the sap that climbs in spring. Diamond leaves open in pairs along the vine, and nine drops hang where the buds would be.',
    closer: {
      title: 'The last drop',
      text: 'The largest stone falls from three leaves and carries its own halo. Turn it, and the green runs from moss to neon.',
    },
  },
  {
    id: 'onde',
    text: 'Onde is a wave. Two lines of diamonds cross twelve times on their way around the wrist, and hold a stone in every gap.',
    closer: {
      title: 'Still water, cut in steps',
      text: 'Long parallel facets show less sparkle and more depth. Twelve of them follow one another like calm between waves.',
    },
  },
]

export const facts: Record<PieceId, { term: string; value: string }[]> = {
  braise: [
    { term: 'Centre', value: 'One oval, brilliant cut, 57 facets' },
    { term: 'Flames', value: '24 pear-shaped diamonds in two layers' },
    { term: 'Halo and band', value: '96 round diamonds' },
    { term: 'Setting', value: 'Rose gold, or platinum with morganite and sapphire' },
  ],
  seve: [
    { term: 'Drops', value: 'Nine pears, the largest in a halo' },
    { term: 'Leaves', value: '47 pointed diamonds' },
    { term: 'Vine and halo', value: '100 round diamonds' },
    { term: 'Setting', value: 'Yellow gold, or platinum with aquamarine' },
  ],
  onde: [
    { term: 'Centres', value: 'Twelve step-cut stones' },
    { term: 'Waves', value: '108 round diamonds' },
    { term: 'Setting', value: 'Platinum, rose gold with amethyst, yellow gold with emerald' },
  ],
}
