import { useMemo } from 'react'
import { useTransientSetting } from '@/hooks/useTransientSetting'
import type { StockChangeRule } from '@/hooks/useFilteredHeatmap'
import type { HeatmapItem } from '@/types/api'

export type StockChangeDirection = 'rising' | 'falling'
export type StockChangeBasis = 'zero' | 'index'

// 지수 기준에 쓸 값 — 종목마다 비교할 지수 등락률(한국은 코스피·코스닥 종목이 각자 자기 지수와 비교한다).
// rateOf가 null이면 지금 보기에는 비교할 지수가 없다. reason은 설정창의 `지수` 선택지에 띄우는 이유다.
export interface StockChangeIndex {
  rateOf: ((item: HeatmapItem) => number | null) | null
  reason: string
}

// 설정창 종목 구성 탭 3) 종목 등락 방향이 쓰는 값 — 한국·일본·미국이 같은 모양으로 넘긴다.
export interface StockChangeSectionState {
  enabled: boolean
  onToggle: () => void
  direction: StockChangeDirection
  onChangeDirection: (direction: StockChangeDirection) => void
  basis: StockChangeBasis
  onChangeBasis: (basis: StockChangeBasis) => void
  // 지수를 고를 수 없는 이유. 고를 수 있으면 null.
  indexUnavailableReason: string | null
}

const ZERO_BASELINE = () => 0

// 종목 등락 방향(켜기·끄기 + 상승·하락 + 0%·지수 기준). 값은 저장하지 않고 이 탭의 메모리에만 둔다. 같은 모드의 네 나라가 함께 쓴다(2026-12-11 사용자 결정).
// 지수 값이 없는 보기에서는 고른 기준은 그대로 두고 0% 기준으로 따라간다 — 설정창에 보이는 값과 실제로 적용되는 값이 같게 한다.
export const stockChangeKey = (taxonomy: string, name: string) => `stockChange.${taxonomy}.${name}`

export function useStockChangeFilter(taxonomy: string, index: StockChangeIndex, active = true) {
  const [enabled, setEnabled] = useTransientSetting(stockChangeKey(taxonomy, 'enabled'), false)
  const [direction, setDirection] = useTransientSetting<StockChangeDirection>(stockChangeKey(taxonomy, 'direction'), 'rising')
  const [basis, setBasis] = useTransientSetting<StockChangeBasis>(stockChangeKey(taxonomy, 'basis'), 'zero')
  const rateOf = index.rateOf
  const effectiveBasis: StockChangeBasis = basis === 'index' && rateOf ? 'index' : 'zero'
  const rule = useMemo<StockChangeRule | null>(() => {
    if (!active || !enabled) return null
    return { direction, baselineOf: effectiveBasis === 'index' && rateOf ? rateOf : ZERO_BASELINE }
  }, [active, enabled, direction, effectiveBasis, rateOf])
  const section: StockChangeSectionState = {
    enabled,
    onToggle: () => setEnabled(prev => !prev),
    direction,
    onChangeDirection: setDirection,
    basis: effectiveBasis,
    onChangeBasis: setBasis,
    indexUnavailableReason: rateOf ? null : index.reason,
  }
  return { rule, section, enabled }
}

// 정규장 밖(프리·애프터) 시각에는 지수 대비를 막는다. 프리마켓의 지수 값은 전날 등락률이고 애프터의 지수 값은 정규장 종가에 멈춰 있어
// 종목 값과 같은 시간대가 아니다(2026-12-09 사용자 결정). 막는 동안은 0% 대비로 거르고 고른 값은 그대로 둔다.
export const INDEX_OUTSIDE_REGULAR_REASON = '정규장 시간에만\n지수와 비교할 수 있습니다.'
