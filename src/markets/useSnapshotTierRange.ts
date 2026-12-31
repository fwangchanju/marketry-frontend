import { useMemo } from 'react'
import { valueRangeExclusions } from '@/utils/marketValueRange'
import { usePageSetting } from '@/hooks/usePageSetting'
import { SNAPSHOT_STOCK_COUNT_DEFAULT, SNAPSHOT_STOCK_COUNTS, snapshotCountRange, snapshotCountRangeLabel, snapshotMarketValueSteps } from '@/utils/snapshotMarketValue'
import type { MarketValueExclusions } from '@/utils/marketValueTier'
import type { HeatmapSectorNode } from '@/types/api'

const NO_EXCLUSIONS: MarketValueExclusions = new Set<string>()
const COUNTS: readonly number[] = SNAPSHOT_STOCK_COUNTS
const LAST_INDEX = COUNTS.length - 1

// 일본·대만·미국의 종목 범위 — 시가총액이 큰 순서의 종목 수로 저장하고, 거를 때만 그 순위의 금액으로 바꾼다.
// 범위는 하나다. 번호 두 개(1·2)는 한국에만 있고, 계정에 남은 2번 값은 읽지 않는다(2026-12-31 사용자 결정).
// 저장 이름은 시장별 접두어('japan.mine.'·'usa.mine.', MARKETRY는 japan.marketry.…)에 붙인다.
export function useSnapshotTierRange(settingPrefix: string, tree: readonly HeatmapSectorNode[]) {
  const tiers = useMemo(() => snapshotMarketValueSteps(tree), [tree])
  const [storedMin, setStoredMin] = usePageSetting<number>(`${settingPrefix}tierRangeMinValue`, SNAPSHOT_STOCK_COUNT_DEFAULT)
  const [storedMax, setStoredMax] = usePageSetting<number | null>(`${settingPrefix}tierRangeMaxValue`, null)
  const { minIndex, maxIndex, label } = useMemo(() => {
    const { count, skip } = snapshotCountRange(storedMin, storedMax)
    return { minIndex: COUNTS.indexOf(count), maxIndex: skip === null ? LAST_INDEX : COUNTS.indexOf(skip) - 1, label: snapshotCountRangeLabel(settingPrefix, count, skip) }
  }, [settingPrefix, storedMin, storedMax])
  const setRange = (min: number, max: number) => {
    setStoredMin(COUNTS[min])
    setStoredMax(COUNTS[max + 1] ?? null)
  }
  const excludedMarketValueTiers = useMemo<MarketValueExclusions>(() => {
    if (minIndex === 0 && maxIndex === LAST_INDEX) return NO_EXCLUSIONS
    return valueRangeExclusions(tiers, minIndex, maxIndex)
  }, [tiers, minIndex, maxIndex])
  return { tiers, minIndex, maxIndex, setRange, excludedMarketValueTiers, countLabel: label }
}
