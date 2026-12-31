import { useMemo } from 'react'
import { useTransientSetting } from '@/hooks/useTransientSetting'
import type { StockChangeRule } from '@/hooks/useFilteredHeatmap'
import type { TaxonomySource } from '@/utils/taxonomyNames'

// 지도에 남길 종목 — 상승만·하락만. null이면 전체다.
export type StockChangeDirection = StockChangeRule['direction'] | null

export interface StockChangeState {
  direction: StockChangeDirection
  // 상승 → 하락 → 전체 순서로 바꾼다.
  toNext: () => void
}

const NEXT_DIRECTION = (direction: StockChangeDirection): StockChangeDirection => (direction === null ? 'rising' : direction === 'rising' ? 'falling' : null)

// 종목 등락 방향 — MAP 툴바의 삼각형 아이콘으로 바꾼다(2027-01-01 사용자 결정, 지수와 비교하던 것은 없앴다). 같은 모드의 네 나라가 함께 쓴다(2026-12-11 사용자 결정).
// 저장하지 않고 이 탭의 메모리에만 둔다(2026-12-29 사용자 결정). 새로고침하면 전체로 돌아간다.
export function useStockChangeFilter(taxonomy: TaxonomySource, active = true): StockChangeState & { rule: StockChangeRule | null } {
  const [direction, setDirection] = useTransientSetting<StockChangeDirection>(`stockChange.${taxonomy}`, null)
  const rule = useMemo<StockChangeRule | null>(() => (active && direction !== null ? { direction } : null), [active, direction])
  return { rule, direction, toNext: () => setDirection(NEXT_DIRECTION) }
}
