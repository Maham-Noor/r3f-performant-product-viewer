import { useEffect, useState } from 'react'

/** True once the page has loaded and the browser has a quiet moment. */
export function usePageSettled() {
  const [settled, setSettled] = useState(false)

  useEffect(() => {
    let cancel = () => {}
    const whenIdle = () => {
      // Safari has no requestIdleCallback.
      if ('requestIdleCallback' in window) {
        const id = requestIdleCallback(() => setSettled(true), { timeout: 2000 })
        cancel = () => cancelIdleCallback(id)
      } else {
        const id = setTimeout(() => setSettled(true), 200)
        cancel = () => clearTimeout(id)
      }
    }
    if (document.readyState === 'complete') whenIdle()
    else window.addEventListener('load', whenIdle, { once: true })
    return () => {
      window.removeEventListener('load', whenIdle)
      cancel()
    }
  }, [])

  return settled
}
