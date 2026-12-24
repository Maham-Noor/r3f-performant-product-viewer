import { useEffect, useRef, useState } from 'react'
import { StoryClock } from './clock'
import { colourAt, grounds, progressAt } from './timeline'

/**
 * Connects the scroll position to the story. Works without 3D too: the ground
 * still changes colour from chapter to chapter.
 */
export function useStory({ gliding }: { gliding: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [clock] = useState(() => new StoryClock())
  /** False once the vitrine covers the story, so nothing is drawn for nobody. */
  const [onScreen, setOnScreen] = useState(true)

  useEffect(() => {
    const story = ref.current
    if (!story) return
    let edges: number[] = []
    const measure = () => {
      const scenes = [...story.querySelectorAll<HTMLElement>('[data-scene]')]
      const tops = scenes.map((scene) => scene.getBoundingClientRect().top + window.scrollY)
      edges = [...tops, story.getBoundingClientRect().bottom + window.scrollY]
    }
    const follow = () => {
      clock.scrollTo(progressAt(window.scrollY, edges), !gliding)
      // The vitrine covers the last screen of the story, so its end is out of
      // sight one screen before it has scrolled away.
      setOnScreen(window.scrollY + window.innerHeight < edges.at(-1)! - 1)
    }
    const resized = new ResizeObserver(() => {
      measure()
      follow()
    })
    const ground = story.querySelector<HTMLElement>('[data-ground]')
    let colour = ''
    const unsubscribe = clock.subscribe((t) => {
      const next = colourAt(grounds, t)
      if (ground && next !== colour) ground.style.backgroundColor = colour = next
    })

    // Start where the page is: a reload halfway down must not replay the story.
    measure()
    clock.scrollTo(progressAt(window.scrollY, edges), true)
    resized.observe(story)
    window.addEventListener('scroll', follow, { passive: true })
    return () => {
      window.removeEventListener('scroll', follow)
      resized.disconnect()
      unsubscribe()
      clock.stop()
    }
  }, [clock, gliding])

  return { ref, clock, onScreen }
}
