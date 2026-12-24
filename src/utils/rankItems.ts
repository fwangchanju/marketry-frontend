export interface RankColumnItem {
  key: string
  sectorName: string
  value: number
  isReference?: boolean
  // 추려서 보여줄 때 상위·하위 사이에 들어가는 생략 칸(⋮, 읽어 주는 이름은 "외 N개") — 막대와 숫자가 없고 누를 수 없다.
  hiddenCount?: number
}

export interface RankColumnsChart {
  rankedItems: RankColumnItem[]
  axisMax: number
}

// 지수 참조 막대의 key(GraphScreen이 정한다) → 시장
export type RankIndexMarket = 'KOSPI' | 'KOSDAQ' | 'NIKKEI225' | 'SP500' | 'TAIEX'
export const INDEX_MARKET_BY_KEY: Record<string, RankIndexMarket | undefined> = {
  'market-index:KOSPI': 'KOSPI',
  'market-index:KOSDAQ': 'KOSDAQ',
  'market-index:NIKKEI225': 'NIKKEI225',
  'market-index:SP500': 'SP500',
  'market-index:TAIEX': 'TAIEX',
}
