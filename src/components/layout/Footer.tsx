import { brand } from '@/data/story'
import { Mark } from './Mark'
import styles from './layout.module.css'

export function Footer() {
  return (
    <footer className={styles.footer}>
      <p className={styles.sign}>
        <Mark />
        {brand}
      </p>
      <p>
        {brand} is a demonstration. The house, its jewels and their prices are invented, and nothing
        here is for sale.
      </p>
      <p>
        Every facet was modelled in code for this page and is drawn live with React Three Fiber.
        No photographs and no stock models.
      </p>
      <a className={styles.up} href="#top">
        Back to the top
      </a>
    </footer>
  )
}
