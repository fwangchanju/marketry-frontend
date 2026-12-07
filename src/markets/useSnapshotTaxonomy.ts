import { useModeSelection } from '@/hooks/useModeSelection'

export type SnapshotTaxonomy = 'MARKETRY' | 'MINE'

const SNAPSHOT_MODES = ['MARKETRY', 'MINE'] as const

// 일본·미국 화면의 Mode(MARKETRY·내 기준). 한국과 같은 Mode 선택(useModeSelection)을 쓴다.
// 한국에서 고른 거래소는 일본·미국에 없으므로 MARKETRY로 보인다.
export function useSnapshotTaxonomy(storageKey?: string) {
  const { taxonomy, select } = useModeSelection({ allowed: SNAPSHOT_MODES, storageKey })
  return { taxonomy: (taxonomy === 'MINE' ? 'MINE' : 'MARKETRY') as SnapshotTaxonomy, selectTaxonomy: select }
}
