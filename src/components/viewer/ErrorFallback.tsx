import styles from './viewer.module.css'

/** The photos are still there and still work, so this only offers another try. */
export function ErrorFallback({ onRetry }: { onRetry: () => void }) {
  return (
    <div className={styles.status} role="status">
      <p>The 3D view didn’t load, so you’re seeing photos.</p>
      <button type="button" className={styles.textButton} onClick={onRetry}>
        Try 3D again
      </button>
    </div>
  )
}
