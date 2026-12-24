import type { ViewerView } from '@/types/viewer'
import {
  PauseIcon,
  PlayIcon,
  ResetIcon,
  TurnLeftIcon,
  TurnRightIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from './icons'
import styles from './viewer.module.css'

type Props = {
  views: ViewerView[]
  /** Null once the visitor has turned the product to an angle of their own. */
  viewId: string | null
  onView: (view: ViewerView) => void
  /** Whether the 3D scene is on screen and can follow orders. */
  live: boolean
  /** 3D may still come. The buttons take their place now, so nothing moves later. */
  pending: boolean
  canOpen3d: boolean
  onOpen3d: () => void
  onShowPhotos: () => void
  spinning: boolean
  onSpin: () => void
  onRotate: (degrees: number) => void
  onZoom: (factor: number) => void
  onReset: () => void
}

/** Plain buttons outside the canvas, so a keyboard or screen reader can use them. */
export function ViewerControls(props: Props) {
  return (
    <div className={styles.controls}>
      <div className={styles.views} role="group" aria-label="Angle">
        {props.views.map((view) => (
          <button
            key={view.id}
            type="button"
            aria-pressed={view.id === props.viewId}
            onClick={() => props.onView(view)}
          >
            {view.label}
          </button>
        ))}
      </div>

      <div className={styles.tools}>
        {props.live || props.pending ? (
          <>
            <div className={styles.icons} role="group" aria-label="Move the view">
              <button type="button" disabled={!props.live} aria-label="Turn left" onClick={() => props.onRotate(-30)}>
                <TurnLeftIcon />
              </button>
              <button type="button" disabled={!props.live} aria-label="Turn right" onClick={() => props.onRotate(30)}>
                <TurnRightIcon />
              </button>
              <button type="button" disabled={!props.live} aria-label="Zoom out" onClick={() => props.onZoom(1.2)}>
                <ZoomOutIcon />
              </button>
              <button type="button" disabled={!props.live} aria-label="Zoom in" onClick={() => props.onZoom(1 / 1.2)}>
                <ZoomInIcon />
              </button>
              <button
                type="button"
                disabled={!props.live}
                aria-label={props.spinning ? 'Stop spinning' : 'Spin slowly'}
                onClick={props.onSpin}
              >
                {props.spinning ? <PauseIcon /> : <PlayIcon />}
              </button>
              <button type="button" disabled={!props.live} aria-label="Reset the view" onClick={props.onReset}>
                <ResetIcon />
              </button>
            </div>
            <button
              type="button"
              className={styles.textButton}
              disabled={!props.live}
              onClick={props.onShowPhotos}
            >
              Show photos
            </button>
          </>
        ) : (
          props.canOpen3d && (
            <button type="button" className={styles.open} onClick={props.onOpen3d}>
              Open in 3D
            </button>
          )
        )}
      </div>
    </div>
  )
}
