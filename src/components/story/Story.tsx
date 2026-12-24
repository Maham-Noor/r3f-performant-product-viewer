import { lazy, Suspense, useCallback, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { ViewerErrorBoundary } from '@/components/viewer/ViewerErrorBoundary'
import { ViewerFallback } from '@/components/viewer/ViewerFallback'
import { StonePicker } from '@/components/vitrine/StonePicker'
import { collection, type Piece } from '@/data/collection'
import { brand, chapters, opening } from '@/data/story'
import { useDeviceCapability } from '@/hooks/useDeviceCapability'
import { useReducedMotion } from '@/hooks/useMediaQuery'
import { usePageSettled } from '@/hooks/usePageSettled'
import type { PieceId } from '@/story/timeline'
import { useStory } from '@/story/useStory'
import { resolveViewerMode, type ViewerChoice } from '@/utils/viewerMode'
import styles from './story.module.css'

const StoryCanvas = lazy(() => import('./StoryCanvas'))
const find = (id: PieceId) => collection.find((piece) => piece.id === id)!

type Props = {
  header: ReactNode
  stones: Record<PieceId, string>
  onStone: (piece: PieceId, stone: string) => void
  /** Opens a piece in the vitrine below. */
  onOpen: (piece: PieceId) => void
  initialChoice?: ViewerChoice
}

/**
 * The page's opening: one 3D stage behind the text, which the scroll position
 * plays like a film. Everything it says is ordinary HTML, and every scene has a
 * photo for visitors who don't get 3D.
 */
export function Story({ header, stones, onStone, onOpen, initialChoice = 'auto' }: Props) {
  const settled = usePageSettled()
  const reducedMotion = useReducedMotion()
  const capability = useDeviceCapability(settled)
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const mode = resolveViewerMode({ choice: initialChoice, capability, reducedMotion, failed })
  const in3d = mode.show === '3d'
  const live = in3d && ready
  const { ref, clock, onScreen } = useStory({ gliding: live && !reducedMotion })

  const handleReady = useCallback(() => setReady(true), [])
  const handleError = useCallback((error: Error) => {
    console.warn('The 3D story is unavailable, showing photos instead.', error)
    setFailed(true)
  }, [])

  /** Dragging anywhere but on text or buttons turns the jewel. */
  const startTurning = (event: PointerEvent<HTMLElement>) => {
    if (!live || event.button !== 0 || (event.target as Element).closest('[data-text], a, button, input, label')) return
    const { pointerId, currentTarget } = event
    let last = { x: event.clientX, time: event.timeStamp }
    clock.grab()
    const move = (next: globalThis.PointerEvent) => {
      if (next.pointerId !== pointerId) return
      clock.drag((next.clientX - last.x) * -0.4, (next.timeStamp - last.time) / 1000)
      last = { x: next.clientX, time: next.timeStamp }
    }
    const stop = (next: globalThis.PointerEvent) => {
      if (next.pointerId !== pointerId) return
      clock.release(next.timeStamp - last.time < 90)
      delete currentTarget.dataset.turning
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
    currentTarget.dataset.turning = ''
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }

  const photo = (id: PieceId, view: string, priority = false) => {
    const piece = find(id)
    return (
      <ViewerFallback
        product={piece}
        variant={piece.variants.find((variant) => variant.id === stones[id])!}
        view={piece.views.find((item) => item.id === view)!}
        sizes="(orientation: portrait) 150vw, 130svh"
        priority={priority}
      />
    )
  }

  return (
    <div
      ref={ref}
      className={styles.story}
      data-live={live || undefined}
      data-story={mode.show === '3d' ? (ready ? '3d' : 'loading') : 'photos'}
      onPointerDown={startTurning}
    >
      {header}
      <div className={styles.ground} data-ground />
      {in3d && (
        <ViewerErrorBoundary onError={handleError}>
          <Suspense fallback={null}>
            {/* Decoration: the text and the vitrine say and do everything it shows. */}
            <div className={styles.stage} aria-hidden="true">
              <StoryCanvas
                clock={clock}
                stones={stones}
                quality={capability?.quality ?? 'low'}
                active={onScreen}
                onReady={handleReady}
                onError={handleError}
              />
            </div>
          </Suspense>
        </ViewerErrorBoundary>
      )}

      <section className={styles.opening} data-scene data-piece="braise" id="top" aria-label={brand}>
        <h1 className={styles.wordmark}>{brand}</h1>
        <div className={styles.photo}>{photo('braise', 'front', true)}</div>
        <div className={styles.lead}>
          <p data-text>{opening}</p>
        </div>
      </section>

      {chapters.map((chapter, i) => (
        <ChapterScenes
          key={chapter.id}
          piece={find(chapter.id)}
          text={chapter.text}
          closer={chapter.closer}
          side={i ? 'start' : 'end'}
          stone={stones[chapter.id]}
          onStone={(stone) => onStone(chapter.id, stone)}
          photo={photo(chapter.id, chapter.id === 'braise' ? 'side' : 'front')}
          closePhoto={photo(chapter.id, 'close')}
        />
      ))}

      <section className={styles.portrait} data-scene aria-labelledby="portrait-title">
        <h2 id="portrait-title" data-text>
          See one up close
        </h2>
        <ul>
          {collection.map((piece) => (
            <li key={piece.id}>
              <div className={styles.photo}>{photo(piece.id as PieceId, 'front')}</div>
              <a
                href="#vitrine"
                onClick={() => onOpen(piece.id as PieceId)}
                onPointerEnter={() => clock.notice(piece.id)}
                onPointerLeave={() => clock.notice(null)}
                onFocus={() => clock.notice(piece.id)}
                onBlur={() => clock.notice(null)}
              >
                <span className={styles.name}>{piece.name}</span>
                <span>{piece.kind}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

type ScenesProps = {
  piece: Piece
  text: string
  closer: { title: string; text: string }
  /** The side of the text. The jewel takes the other one. */
  side: 'start' | 'end'
  stone: string
  onStone: (stone: string) => void
  photo: ReactNode
  closePhoto: ReactNode
}

function ChapterScenes({ piece, text, closer, side, stone, onStone, photo, closePhoto }: ScenesProps) {
  const other = side === 'start' ? 'end' : 'start'
  return (
    <>
      <section
        className={styles.chapter}
        data-scene
        data-piece={piece.id}
        data-side={side}
        id={piece.id}
        aria-labelledby={`${piece.id}-title`}
      >
        <h2 className={styles.title} id={`${piece.id}-title`} style={{ '--letters': piece.name.length } as CSSProperties}>
          <span>{piece.name}</span>
        </h2>
        <div className={styles.photo}>{photo}</div>
        <div className={styles.copy}>
          <div data-text>
            <p>{text}</p>
            <StonePicker piece={piece.name} variants={piece.variants} selected={stone} onSelect={onStone} />
          </div>
        </div>
      </section>
      <section
        className={styles.closer}
        data-scene
        data-piece={piece.id}
        data-side={other}
        aria-labelledby={`${piece.id}-closer`}
      >
        <div className={styles.photo}>{closePhoto}</div>
        <div className={styles.copy}>
          <div data-text>
            <h3 id={`${piece.id}-closer`}>{closer.title}</h3>
            <p>{closer.text}</p>
          </div>
        </div>
      </section>
    </>
  )
}
