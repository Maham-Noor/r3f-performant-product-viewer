import { useCallback, useState } from 'react'
import { Footer } from '@/components/layout/Footer'
import { Passage } from '@/components/layout/Passage'
import { Header } from '@/components/layout/Header'
import { Story } from '@/components/story/Story'
import { Vitrine } from '@/components/vitrine/Vitrine'
import { braise, onde, seve } from '@/data/collection'
import type { PieceId } from '@/story/timeline'
import type { ViewerChoice } from '@/utils/viewerMode'

export function CollectionPage({ viewer }: { viewer?: ViewerChoice }) {
  const [selected, setSelected] = useState<PieceId>('braise')
  /** Shared by the story and the vitrine: a stone picked in one shows in both. */
  const [stones, setStones] = useState<Record<PieceId, string>>({
    braise: braise.variants[0]!.id,
    seve: seve.variants[0]!.id,
    onde: onde.variants[0]!.id,
  })
  const setStone = useCallback(
    (piece: PieceId, stone: string) => setStones((current) => ({ ...current, [piece]: stone })),
    [],
  )

  return (
    <>
      <a className="skip" href="#vitrine">
        Skip to the vitrine
      </a>
      <main>
        <Story header={<Header />} stones={stones} onStone={setStone} onOpen={setSelected} initialChoice={viewer} />
        <Vitrine
          selected={selected}
          onSelect={setSelected}
          stones={stones}
          onStone={setStone}
          initialChoice={viewer}
        />
      </main>
      <Footer />
      <Passage />
    </>
  )
}
