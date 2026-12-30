import { useMemo } from 'react'
import { valueRangeExclusions } from '@/utils/marketValueRange'
import { usePageSetting } from '@/hooks/usePageSetting'
import { SNAPSHOT_STOCK_COUNT_DEFAULT, SNAPSHOT_STOCK_COUNTS, snapshotCountRange, snapshotCountRangeLabel, snapshotMarketValueSteps } from '@/utils/snapshotMarketValue'
import { SECOND_TIER_MAX_ITEM, SECOND_TIER_MIN_ITEM, SECOND_TIER_SNAPSHOT, TIER_RANGE_SLOT_ITEM, toTierRangeSlot, type TierRangeSlot } from '@/utils/tierRangeSlot'
import type { MarketValueExclusions } from '@/utils/marketValueTier'
import type { HeatmapSectorNode } from '@/types/api'

const NO_EXCLUSIONS: MarketValueExclusions = new Set<string>()
const COUNTS: readonly number[] = SNAPSHOT_STOCK_COUNTS
const LAST_INDEX = COUNTS.length - 1

// 일본·대만·미국의 종목 범위 — 시가총액이 큰 순서의 종목 수로 저장하고, 거를 때만 그 순위의 금액으로 바꾼다.
// 저장 이름은 시장별 접두어('japan.mine.'·'usa.mine.', MARKETRY는 japan.marketry.…)에 붙인다.
export function useSnapshotTierRange(settingPrefix: string, tree: readonly HeatmapSectorNode[]) {
  const tiers = useMemo(() => snapshotMarketValueSteps(tree), [tree])
  const [firstMin, setFirstMin] = usePageSetting<number>(`${settingPrefix}tierRangeMinValue`, SNAPSHOT_STOCK_COUNT_DEFAULT)
  const [firstMax, setFirstMax] = usePageSetting<number | null>(`${settingPrefix}tierRangeMaxValue`, null)
  const [secondMin, setSecondMin] = usePageSetting<number>(`${settingPrefix}${SECOND_TIER_MIN_ITEM}`, SECOND_TIER_SNAPSHOT.count)
  const [secondMax, setSecondMax] = usePageSetting<number | null>(`${settingPrefix}${SECOND_TIER_MAX_ITEM}`, SECOND_TIER_SNAPSHOT.skip)
  const [storedSlot, setSlot] = usePageSetting<TierRangeSlot>(`${settingPrefix}${TIER_RANGE_SLOT_ITEM}`, 0)
  const slot = toTierRangeSlot(storedSlot)
  // 막대를 옮기면 켜진 번호의 범위가 바뀐다.
  const [storedMin, storedMax, setStoredMin, setStoredMax] = slot === 1 ? [secondMin, secondMax, setSecondMin, setSecondMax] : [firstMin, firstMax, setFirstMin, setFirstMax]
  const { minIndex, maxIndex, label } = useMemo(() => {
    const { count, skip } = snapshotCountRange(storedMin, storedMax)
    return { minIndex: COUNTS.indexOf(count), maxIndex: skip === null ? LAST_INDEX : COUNTS.indexOf(skip) - 1, label: snapshotCountRangeLabel(count, skip) }
  }, [storedMin, storedMax])
  const setRange = (min: number, max: number) => {
    setStoredMin(COUNTS[min])
    setStoredMax(COUNTS[max + 1] ?? null)
  }
  const excludedMarketValueTiers = useMemo<MarketValueExclusions>(() => {
    if (minIndex === 0 && maxIndex === LAST_INDEX) return NO_EXCLUSIONS
    return valueRangeExclusions(tiers, minIndex, maxIndex)
  }, [tiers, minIndex, maxIndex])
  return { tiers, slot, setSlot, minIndex, maxIndex, setRange, excludedMarketValueTiers, countLabel: label }
}
