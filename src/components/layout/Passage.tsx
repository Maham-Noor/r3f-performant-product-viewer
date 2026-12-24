import { useEffect, useRef } from 'react'
import styles from './layout.module.css'

const CLOSE_MS = 520
const OPEN_MS = 820
/** Covered for this long, so the scene can draw its new place before it shows. */
const HOLD_MS = 160

/** The whole screen with an eight-sided hole of this size in the middle. */
function aperture(radius: number, turn: number) {
  const { innerWidth: width, innerHeight: height } = window
  const corners = Array.from({ length: 9 }, (_, i) => {
    const angle = ((i + 0.5) / 8) * Math.PI * 2 + turn
    return `${width / 2 + Math.cos(angle) * radius}px ${height / 2 + Math.sin(angle) * radius}px`
  })
  return `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${corners.join(', ')})`
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Carries the visitor to a distant part of the page. Smooth scrolling would race
 * through every scene on the way, so an aperture shaped like a cut stone closes,
 * the page moves while nobody sees it, and it opens again at the destination.
 * Without JavaScript the links are ordinary links.
 */
export function Passage() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const cover = ref.current
    if (!cover) return
    let busy = false

    const travel = async (target: HTMLElement) => {
      busy = true
      const open = aperture(Math.hypot(window.innerWidth, window.innerHeight) * 0.56, 0)
      const closed = aperture(0, 0.9)
      cover.style.backgroundColor = getComputedStyle(target).getPropertyValue('--ground') || '#1a0d1f'
      cover.style.visibility = 'visible'
      try {
        await cover.animate([{ clipPath: open }, { clipPath: closed }], {
          duration: CLOSE_MS,
          easing: 'cubic-bezier(0.6, 0, 0.3, 1)',
          fill: 'forwards',
        }).finished
        target.scrollIntoView({ behavior: 'instant' })
        await pause(HOLD_MS)
        await cover.animate([{ clipPath: closed }, { clipPath: open }], {
          duration: OPEN_MS,
          easing: 'cubic-bezier(0.5, 0, 0.15, 1)',
          fill: 'forwards',
        }).finished
      } finally {
        cover.style.visibility = ''
        for (const animation of cover.getAnimations()) animation.cancel()
        busy = false
      }
    }

    const follow = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]')
      const target = link && document.getElementById(link.hash.slice(1))
      if (!link || !target) return
      event.preventDefault()
      if (busy) return
      window.history.pushState(null, '', link.hash)
      // Keyboard and screen reader users continue from where they arrive.
      target.tabIndex = -1
      target.focus({ preventScroll: true })

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        target.scrollIntoView({ behavior: 'instant' })
        return
      }
      const distance = Math.abs(target.getBoundingClientRect().top)
      if (distance > window.innerHeight * 1.6) void travel(target)
      else target.scrollIntoView({ behavior: 'smooth' })
    }

    document.addEventListener('click', follow)
    return () => document.removeEventListener('click', follow)
  }, [])

  return <div ref={ref} className={styles.passage} data-passage aria-hidden="true" />
}
