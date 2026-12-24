import { useId } from 'react'
import type { ViewerVariant } from '@/types/viewer'
import styles from './stones.module.css'

type Props = {
  /** Which piece this is for. Read out, not shown. */
  piece: string
  variants: ViewerVariant[]
  selected: string
  onSelect: (id: string) => void
}

/** Real radio buttons, so arrow keys and screen readers work without extra code. */
export function StonePicker({ piece, variants, selected, onSelect }: Props) {
  const name = useId()
  return (
    <fieldset className={styles.picker}>
      <legend className="visually-hidden">Stone for {piece}</legend>
      {variants.map(({ id, label }) => (
        <label key={id}>
          <input type="radio" name={name} value={id} checked={id === selected} onChange={() => onSelect(id)} />
          <span className={styles.stone} data-stone={id} />
          <span className={styles.label}>{label}</span>
        </label>
      ))}
    </fieldset>
  )
}
