import { useModeSelection } from '@/hooks/useModeSelection'
import type { TaxonomySelection } from '@/hooks/useTaxonomySelection'
import { snapshotMarketInfo, type SnapshotMarket } from '@/utils/markets'

// MARKETRY는 모든 시장에 있고, 일본·미국은 내 기준, 대만은 거래소(KRX) 업종을 더 고를 수 있다.
export type SnapshotTaxonomy = TaxonomySelection

const ALLOWED = { MINE: ['MARKETRY', 'MINE'], KRX: ['MARKETRY', 'KRX'] } as const

// 일본·미국·대만 화면의 Mode. 한국과 같은 Mode 선택(useModeSelection)을 쓴다.
// 다른 시장에서 고른 Mode가 이 시장에 없으면 MARKETRY로 보인다.
export function useSnapshotTaxonomy(market: SnapshotMarket, storageKey?: string) {
  const { mode } = snapshotMarketInfo(market)
  const { taxonomy: selected, select } = useModeSelection({ allowed: ALLOWED[mode], storageKey })
  const taxonomy: SnapshotTaxonomy = selected === mode ? mode : 'MARKETRY'
  return { taxonomy, selectTaxonomy: select }
}
