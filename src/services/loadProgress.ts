// Download progress, kept apart from the 3D code so the page can show it
// without importing three.js.
type Listener = () => void

const progress = new Map<string, number>()
const listeners = new Set<Listener>()

export function reportProgress(url: string, loaded: number, total: number) {
  const next = total > 0 ? Math.min(1, loaded / total) : 0
  // Whole percents only: anything finer re-renders without visible change.
  const rounded = Math.floor(next * 100) / 100
  if (progress.get(url) === rounded) return
  progress.set(url, rounded)
  listeners.forEach((listener) => listener())
}

export const getProgress = (url: string) => progress.get(url) ?? 0

export function subscribeToProgress(listener: Listener) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
