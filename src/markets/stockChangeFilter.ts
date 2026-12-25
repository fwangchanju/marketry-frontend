import { useMemo } from 'react'
import { usePageSetting } from '@/hooks/usePageSetting'
import { useTransientSetting } from '@/hooks/useTransientSetting'
import type { StockChangeRule } from '@/hooks/useFilteredHeatmap'
import type { HeatmapItem } from '@/types/api'
import { profileSettingKey, type SettingsProfile } from '@/utils/settingsSchema'
import type { TaxonomySource } from '@/utils/taxonomyNames'

export type StockChangeDirection = 'rising' | 'falling'
export type StockChangeBasis = 'zero' | 'index'
// 설정창의 네 버튼. 저장값은 예전 그대로 기준(0%·지수)과 방향(상승·하락) 두 개로 둔다.
export type StockChangeChoice = 'rising' | 'falling' | 'outperform' | 'underperform'

const choiceOf = (basis: StockChangeBasis, direction: StockChangeDirection): StockChangeChoice =>
  basis === 'index' ? (direction === 'rising' ? 'outperform' : 'underperform') : direction

// 지수 기준에 쓸 값 — 종목마다 비교할 지수 등락률(한국은 코스피·코스닥 종목이 각자 자기 지수와 비교한다).
// rateOf가 null이면 지금 보기에는 비교할 지수가 없다. reason은 설정창의 아웃퍼폼·언더퍼폼 버튼에 띄우는 이유다.
export interface StockChangeIndex {
  rateOf: ((item: HeatmapItem) => number | null) | null
  reason: string
}

// 설정창 종목 구성 탭 3) 종목 등락 방향이 쓰는 값 — 한국·일본·미국이 같은 모양으로 넘긴다.
export interface StockChangeSectionState {
  enabled: boolean
  onToggle: () => void
  choice: StockChangeChoice
  onChangeChoice: (choice: StockChangeChoice) => void
  // 아웃퍼폼·언더퍼폼을 고를 수 없는 이유. 고를 수 있으면 null.
  indexUnavailableReason: string | null
}

const ZERO_BASELINE = () => 0

// 종목 등락 방향(켜기·끄기 + 상승·하락 + 0%·지수 기준). 같은 모드의 네 나라가 함께 쓴다(2026-12-11 사용자 결정).
// 기준(0%·지수)과 상승·하락은 다른 화면 설정처럼 계정에 저장한다(2026-12-16 사용자 결정). 켜기·끄기만 켜 둔 채 잊지 않게 저장하지 않고 이 탭의 메모리에만 둔다.
// 지수 값이 없는 보기에서는 고른 기준은 그대로 두고 0% 기준으로 따라간다 — 설정창에 보이는 값과 실제로 적용되는 값이 같게 한다.
export const stockChangeKey = (taxonomy: string, name: string) => `stockChange.${taxonomy}.${name}`

const PROFILE_OF: Record<TaxonomySource, SettingsProfile> = { MARKETRY: 'marketry', KRX: 'exchange', MINE: 'mine' }

export function useStockChangeFilter(taxonomy: TaxonomySource, index: StockChangeIndex, active = true) {
  const [enabled, setEnabled] = useTransientSetting(stockChangeKey(taxonomy, 'enabled'), false)
  const [direction, setDirection] = usePageSetting<StockChangeDirection>(profileSettingKey(PROFILE_OF[taxonomy], 'heatmap.stockChangeDirection'), 'rising')
  const [basis, setBasis] = usePageSetting<StockChangeBasis>(profileSettingKey(PROFILE_OF[taxonomy], 'heatmap.stockChangeBasis'), 'zero')
  const rateOf = index.rateOf
  const effectiveBasis: StockChangeBasis = basis === 'index' && rateOf ? 'index' : 'zero'
  const rule = useMemo<StockChangeRule | null>(() => {
    if (!active || !enabled) return null
    return { direction, baselineOf: effectiveBasis === 'index' && rateOf ? rateOf : ZERO_BASELINE }
  }, [active, enabled, direction, effectiveBasis, rateOf])
  const section: StockChangeSectionState = {
    enabled,
    onToggle: () => setEnabled(prev => !prev),
    // 꺼 둔 동안에는 거르지 않으니 저장한 기준을 그대로 보여 준다(한국은 꺼 두면 지수 값을 받지 않아 늘 0%로 보였다).
    choice: choiceOf(enabled ? effectiveBasis : basis, direction),
    onChangeChoice: choice => {
      setBasis(choice === 'outperform' || choice === 'underperform' ? 'index' : 'zero')
      setDirection(choice === 'rising' || choice === 'outperform' ? 'rising' : 'falling')
    },
    indexUnavailableReason: rateOf ? null : index.reason,
  }
  return { rule, section, enabled }
}

// 정규장 밖(프리·애프터) 시각에는 아웃퍼폼·언더퍼폼을 막는다. 프리마켓의 지수 값은 전날 등락률이고 애프터의 지수 값은 정규장 종가에 멈춰 있어
// 종목 값과 같은 시간대가 아니다(2026-12-09 사용자 결정). 막는 동안은 상승·하락으로 거르고 고른 값은 그대로 둔다.
export const INDEX_OUTSIDE_REGULAR_REASON = '정규장 시간에만\n지수와 비교할 수 있습니다.'

// 애프터 별도 기준을 고른 동안 아웃퍼폼·언더퍼폼을 막을 때 쓰는 공통 안내(2026-12-20 사용자 지정).
// 나라별 화면에서 같은 문구를 보여 주도록 여기에 두고, '애프터마켓'은 툴바 배지와 같게 붙여 쓴다.
export const INDEX_AFTER_HOURS_UNSUPPORTED_REASON = '애프터마켓 세션에서는\n지수와 비교할 수 없습니다.'
