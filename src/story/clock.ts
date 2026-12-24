import { clamp, damp } from '@/utils/camera'

type Listener = (t: number) => void

/** How long the jewels keep swaying after the visitor's last move. */
const AWAKE_MS = 7000
/** Further than this, in sections, is a jump. Gliding would race through the story. */
const JUMP = 1.5

/**
 * Follows the scroll position a moment late, so jewels glide even when a mouse
 * wheel jumps. Runs only while something is still catching up.
 */
export class StoryClock {
  now = 0
  /** Extra turn from dragging, in degrees. */
  turn = 0
  private spin = 0
  private dragging = false
  /** The piece whose name is hovered or focused. */
  noticed: string | null = null
  private goal = 0
  private awakeUntil = 0
  private frame = 0
  private last = 0
  private listeners = new Set<Listener>()

  subscribe(listener: Listener) {
    this.listeners.add(listener)
    listener(this.now)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /** `instant` skips the gliding, for photos and for people who want less motion. */
  scrollTo(t: number, instant = false) {
    this.goal = t
    if (!instant) this.wake()
    if (instant || Math.abs(t - this.now) > JUMP) {
      this.now = t
      this.tell()
      return
    }
    this.run()
  }

  /** Takes hold of the jewel and stops any spin. */
  grab() {
    this.dragging = true
    this.spin = 0
  }

  drag(degrees: number, seconds: number) {
    this.turn += degrees
    this.spin = this.spin * 0.6 + (degrees / Math.max(seconds, 0.001)) * 0.4
    this.wake()
  }

  /** Lets go. A jewel released mid-move keeps spinning, one held still doesn't. */
  release(thrown: boolean) {
    this.dragging = false
    this.spin = thrown ? clamp(this.spin, -420, 420) : 0
  }

  /** Moves the spin along by one frame. True while the jewel is still turning. */
  advance(seconds: number) {
    if (this.dragging) return true
    this.turn += this.spin * seconds
    this.spin = damp(this.spin, 0, 2.2, seconds)
    // Drifts back, so the next chapter starts from the angle it was made for.
    if (Math.abs(this.spin) < 20) this.turn = damp(this.turn, 0, 0.9, seconds)
    if (Math.abs(this.turn) > 0.05 || Math.abs(this.spin) > 0.5) return true
    this.turn = this.spin = 0
    return false
  }

  /** Points out a piece, because its name is hovered or focused. */
  notice(piece: string | null) {
    this.noticed = piece
    this.wake()
    this.tell()
  }

  /** The visitor did something: let the stones catch the light for a while. */
  wake() {
    this.awakeUntil = performance.now() + AWAKE_MS
  }

  /** From 1 (just touched) to 0 (asleep, nothing is drawn). */
  liveliness(time = performance.now()) {
    const left = Math.min(1, Math.max(0, (this.awakeUntil - time) / 2500))
    return left * left * (3 - 2 * left)
  }

  stop() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
  }

  private tell() {
    for (const listener of this.listeners) listener(this.now)
  }

  private run() {
    if (this.frame) return
    this.last = performance.now()
    const step = (time: number) => {
      const seconds = Math.min(Math.max(time - this.last, 0) / 1000, 1 / 20)
      this.last = time
      this.now = damp(this.now, this.goal, 6.5, seconds)
      if (Math.abs(this.now - this.goal) < 0.0004) this.now = this.goal
      this.tell()
      this.frame = this.now === this.goal ? 0 : requestAnimationFrame(step)
    }
    this.frame = requestAnimationFrame(step)
  }
}
