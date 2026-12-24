import type { Quality } from '@/types/viewer'

export type QualitySettings = {
  /** Phones report 3, which would mean nine times the pixels of 1. */
  maxDpr: number
  contactShadow: number
  /** Size of the shadow the product casts on itself. 0 turns it off. */
  selfShadow: number
  /** How often light is followed around inside a large stone. */
  bounces: number
}

export const QUALITY: Record<Quality, QualitySettings> = {
  high: { maxDpr: 2, contactShadow: 1024, selfShadow: 2048, bounces: 5 },
  medium: { maxDpr: 1.5, contactShadow: 512, selfShadow: 1024, bounces: 4 },
  low: { maxDpr: 1, contactShadow: 256, selfShadow: 0, bounces: 3 },
}
