/** Frames per decision: long enough to be fair, short enough to feel quick. */
const SAMPLE = 24
const TOO_SLOW = 1000 / 45
const SMOOTH = 1000 / 56
const LOWEST = 0.6

/**
 * Finds the resolution a device can draw smoothly. Goes down as soon as frames
 * are late, and back up once things have been smooth for a while.
 */
export class Pace {
  /** Pixel ratio for moving pictures. */
  dpr: number
  private readonly full: number
  private total = 0
  private count = 0
  private smooth = 0
  /** Smooth samples needed before trying more. Doubles when trying was a mistake. */
  private patience = 2
  private justRaised = false

  constructor(full: number) {
    this.full = full
    this.dpr = full
  }

  /** Forgets the running sample, after a pause between two movements. */
  pause() {
    this.total = 0
    this.count = 0
  }

  /** Takes one frame time. Returns true when `dpr` has changed. */
  frame(ms: number) {
    this.total += ms
    this.count += 1
    if (this.count < SAMPLE) return false
    const average = this.total / this.count
    this.pause()

    const before = this.dpr
    if (average > TOO_SLOW) {
      this.smooth = 0
      if (this.justRaised) this.patience = Math.min(this.patience * 2, 32)
      this.justRaised = false
      // Work grows with the number of pixels, so aim straight for the goal.
      this.dpr = Math.max(LOWEST, this.dpr * Math.max(0.7, Math.sqrt(TOO_SLOW / average)))
    } else if (average < SMOOTH && this.dpr < this.full) {
      this.smooth += 1
      if (this.smooth >= this.patience) {
        this.smooth = 0
        this.justRaised = true
        this.dpr = Math.min(this.full, this.dpr * 1.2)
      }
    } else {
      this.justRaised = false
    }
    return this.dpr !== before
  }
}
