import { collection } from '@/data/collection'
import { brand } from '@/data/story'
import { Mark } from './Mark'
import styles from './layout.module.css'

export function Header() {
  return (
    <header className={styles.header}>
      <a className={styles.brand} href="#top">
        <Mark />
        {brand}
      </a>
      <nav aria-label="Page">
        {collection.map(({ id, name }) => (
          <a key={id} href={`#${id}`}>
            {name}
          </a>
        ))}
        <a href="#vitrine">Vitrine</a>
      </nav>
    </header>
  )
}
