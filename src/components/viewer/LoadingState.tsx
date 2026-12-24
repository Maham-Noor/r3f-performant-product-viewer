import { useSyncExternalStore } from 'react'
import { getProgress, subscribeToProgress } from '@/services/loadProgress'
import styles from './viewer.module.css'

/** A quiet line under the photo. The photo itself stays put while 3D loads. */
export function LoadingState({ url }: { url: string }) {
  const progress = useSyncExternalStore(
    subscribeToProgress,
    () => getProgress(url),
    () => 0,
  )
  const percent = Math.round(progress * 100)

  return (
    <div className={styles.status}>
      <div
        className={styles.progress}
        role="progressbar"
        aria-label="Loading the 3D view"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span style={{ transform: `scaleX(${Math.max(progress, 0.04)})` }} />
      </div>
      <p>{percent < 100 ? 'Loading 3D' : 'Setting up the lights'}</p>
    </div>
  )
}
