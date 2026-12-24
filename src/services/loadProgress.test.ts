import { expect, it, vi } from 'vitest'
import { getProgress, reportProgress, subscribeToProgress } from './loadProgress'

it('reports whole percents, and only when they change', () => {
  const listener = vi.fn()
  const stop = subscribeToProgress(listener)
  reportProgress('/a.glb', 100, 1000)
  reportProgress('/a.glb', 101, 1000)
  reportProgress('/a.glb', 500, 1000)
  expect(getProgress('/a.glb')).toBe(0.5)
  expect(listener).toHaveBeenCalledTimes(2)

  stop()
  reportProgress('/a.glb', 1000, 1000)
  expect(listener).toHaveBeenCalledTimes(2)
})

it('survives a missing or wrong total', () => {
  reportProgress('/b.glb', 500, 0)
  expect(getProgress('/b.glb')).toBe(0)
  reportProgress('/b.glb', 1500, 1000)
  expect(getProgress('/b.glb')).toBe(1)
})
