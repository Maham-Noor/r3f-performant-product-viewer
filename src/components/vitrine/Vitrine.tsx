import { AnimatePresence, useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { ProductViewer } from '@/components/viewer'
import { collection } from '@/data/collection'
import { chapters, facts } from '@/data/story'
import type { PieceId } from '@/story/timeline'
import type { ViewerChoice } from '@/utils/viewerMode'
import { StonePicker } from './StonePicker'
import styles from './vitrine.module.css'

type Props = {
  selected: PieceId
  onSelect: (piece: PieceId) => void
  stones: Record<PieceId, string>
  onStone: (piece: PieceId, stone: string) => void
  initialChoice?: ViewerChoice
}

/** The display case: one piece at a time, with full control over the view. */
export function Vitrine({ selected, onSelect, stones, onStone, initialChoice }: Props) {
  const still = useReducedMotion()
  const piece = collection.find(({ id }) => id === selected)!
  const text = chapters.find(({ id }) => id === selected)!.text

  return (
    <section id="vitrine" className={styles.vitrine} data-piece={selected} aria-labelledby="vitrine-title">
      <h2 id="vitrine-title" className="visually-hidden">
        Vitrine
      </h2>
      <fieldset className={styles.pieces}>
        <legend className="visually-hidden">Piece</legend>
        {collection.map(({ id, name }) => (
          <label key={id}>
            <input
              type="radio"
              name="piece"
              value={id}
              checked={id === selected}
              onChange={() => onSelect(id as PieceId)}
            />
            <span>{name}</span>
          </label>
        ))}
      </fieldset>

      <div className={styles.columns}>
        <ProductViewer
          key={selected}
          className={styles.viewer}
          product={piece}
          variantId={stones[selected]}
          initialChoice={initialChoice}
          photoSizes="(max-width: 980px) 100vw, 62vw"
        />
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={selected}
            className={styles.about}
            initial={{ opacity: 0, x: still ? 0 : 36 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: still ? 0 : -24 }}
            transition={{ duration: still ? 0 : 0.36, ease: [0.22, 0.7, 0.16, 1] }}
          >
            <h3>
              {piece.name}, {piece.kind}
            </h3>
            <p>{text}</p>
            <StonePicker
              piece={piece.name}
              variants={piece.variants}
              selected={stones[selected]}
              onSelect={(stone) => onStone(selected, stone)}
            />
            <dl>
              {facts[selected].map(({ term, value }) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
              <div>
                <dt>Demo price</dt>
                <dd>{piece.price}, invented for this demonstration</dd>
              </div>
            </dl>
          </m.div>
        </AnimatePresence>
      </div>
    </section>
  )
}
