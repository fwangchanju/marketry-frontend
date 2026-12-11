import { useMemo } from 'react'
import { valueRangeAt, valueRangeExclusions, valueRangeIndexes } from '@/utils/marketValueRange'
import { usePageSetting } from '@/hooks/usePageSetting'
import { SNAPSHOT_MARKET_VALUE_DEFAULT_MIN, snapshotMarketValueSteps } from '@/utils/snapshotMarketValue'
import type { MarketValueExclusions } from '@/utils/marketValueTier'
import type { CurrencyUnit } from '@/utils/currencyUnit'

const NO_EXCLUSIONS: MarketValueExclusions = new Set<string>()

// 일본·미국 지도의 시가총액 범위 — 값은 금액으로 저장한다(한국 지도와 같은 방식, 상한 null은 무제한).
// 저장 이름은 시장별 접두어('japan.mine.'·'usa.mine.', MARKETRY는 japan.marketry.…)에 붙인다. 기본 하한은 시장마다 다르다(SNAPSHOT_MARKET_VALUE_DEFAULT_MIN).
export function useSnapshotTierRange(settingPrefix: string, unit: CurrencyUnit) {
  const tiers = useMemo(() => snapshotMarketValueSteps(unit), [unit])
  const [minValue, setMinValue] = usePageSetting<number>(`${settingPrefix}tierRangeMinValue`, unit === '원' ? 0 : SNAPSHOT_MARKET_VALUE_DEFAULT_MIN[unit])
  const [maxValue, setMaxValue] = usePageSetting<number | null>(`${settingPrefix}tierRangeMaxValue`, null)
  const found = valueRangeIndexes(tiers, minValue, maxValue)
  const minIndex = Math.max(0, found.minIndex)
  const maxIndex = Math.max(minIndex, found.maxIndex)
  const setRange = (min: number, max: number) => {
    const range = valueRangeAt(tiers, min, max)
    setMinValue(range.min)
    setMaxValue(range.max)
  }
  const excludedMarketValueTiers = useMemo<MarketValueExclusions>(() => {
    if (tiers.length === 0 || (minIndex === 0 && maxIndex === tiers.length - 1)) return NO_EXCLUSIONS
    return valueRangeExclusions(tiers, minIndex, maxIndex)
  }, [tiers, minIndex, maxIndex])
  return { tiers, minIndex, maxIndex, setRange, excludedMarketValueTiers }
}
