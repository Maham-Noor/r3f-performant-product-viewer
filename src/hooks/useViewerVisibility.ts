import { useEffect, useRef, useState } from 'react'

/**
 * `visible` follows the viewer in and out of view, so it can stop working when
 * nobody is looking. `seen` stays true, so scrolling away never reloads it.
 */
export function useViewerVisibility<T extends Element>(margin = '100px') {
  const ref = useRef<T>(null)
  const [visible, setVisible] = useState(false)
  const [seen, setSeen] = useState(false)

  useEffect(() => {
    if (!ref.current) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        const inView = Boolean(entry?.isIntersecting)
        setVisible(inView)
        if (inView) setSeen(true)
      },
      { rootMargin: margin },
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [margin])

  return { ref, visible, seen }
}
