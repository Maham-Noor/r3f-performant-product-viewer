import { useGLTF } from '@react-three/drei'
import type { ModelFile } from '@/types/viewer'
import { reportProgress } from './loadProgress'

/** Our own copy. Drei's default is a Google CDN. Only fetched for DRACO files. */
const DRACO_PATH = `${import.meta.env.BASE_URL}draco/`

type ExtendLoader = NonNullable<Parameters<typeof useGLTF>[3]>
type Loader = Parameters<ExtendLoader>[0]

const patched = new WeakSet<Loader>()
const sizes = new Map<string, number>()

/** useGLTF has no progress option, so listen in on the loader it uses. */
const trackProgress: ExtendLoader = (loader) => {
  // R3F reuses one loader for every model: wrap it only once.
  if (patched.has(loader)) return
  patched.add(loader)
  const load = loader.load.bind(loader)
  loader.load = (url, onLoad, onProgress, onError) =>
    load(
      url,
      onLoad,
      (event) => {
        // Servers that compress on the fly don't send a total size.
        reportProgress(url, event.loaded, event.total || (sizes.get(url) ?? 0))
        onProgress?.(event)
      },
      onError,
    )
}

/**
 * Loads a model, compressed with DRACO, Meshopt or neither. Suspends while
 * loading, throws if it fails, and never downloads the same file twice.
 */
export function useModel({ url, bytes }: ModelFile) {
  sizes.set(url, bytes)
  return useGLTF(url, DRACO_PATH, true, trackProgress)
}

/** Failures are cached as well, so forget the file before trying again. */
export const forgetModel = (url: string) => useGLTF.clear(url)
