import { useMemo } from 'react'
import { useQueries, type UseQueryResult } from '@tanstack/react-query'
import type { CalendarDay, CalendarSource } from '@/markets/calendarSource'
import { SNAPSHOT_MARKETS } from '@/markets/snapshotMarkets'
import { marketQuotesQuery, useMarketIndexCloses, useMarketQuotes, useMarketSnapshotTimes, type MarketQuoteSnapshot } from '@/markets/useMarketQuotes'
import { useSnapshotColorSettings } from '@/markets/useSnapshotColorSettings'
import { useSnapshotGraphPreferences } from '@/markets/useSnapshotGraphPreferences'
import { useSnapshotMarketSummary, type SnapshotFixedDay } from '@/markets/useSnapshotMarketSummary'
import { useSnapshotSectorExclusion } from '@/markets/useSnapshotSectorExclusion'
import { useSnapshotTierRange } from '@/markets/useSnapshotTierRange'
import { indexChangeRate, shiftDate } from '@/utils/indexChange'
import { groupRatesByDepth } from '@/utils/leadingGroups'
import { valueRangeExclusions } from '@/utils/marketValueRange'
import type { SnapshotMarket } from '@/utils/markets'
import { queued } from '@/utils/requestQueue'
import { countVisibleItems } from '@/utils/sectorExclusion'
import { keepCloseRows, nextMonthKey, snapshotTimesAsDays } from '@/utils/snapshotPick'
import { snapshotMarketValueSteps } from '@/utils/snapshotMarketValue'
import { formatStockCountLabel } from '@/utils/stockCountLabel'
import { usaSessionAt } from '@/utils/usaMarketSession'

// 다른 화면에서 고른 날짜와 상관없이 최신 시세를 받는다.
const LIVE_DAY: SnapshotFixedDay = { time: null, isResolving: false }
// 첫날 등락률의 기준이 되는 전 거래일 종가까지 받는다.
const INDEX_LOOKBACK_DAYS = 14

const combineDays = (results: UseQueryResult<MarketQuoteSnapshot>[]) => ({
  snapshots: results.map(result => result.data),
  isError: results.some(result => result.isError),
  isSuccess: results.every(result => result.isSuccess),
  retry: () => Promise.all(results.filter(result => result.isError).map(result => result.refetch())),
})

// 일본·대만·미국 CALENDAR의 한 달. month가 null이면 최근 달이다. 분류는 COMPARE처럼 MARKETRY만 쓴다.
export function useSnapshotCalendar(market: SnapshotMarket, month: string | null): CalendarSource {
  const { closeClock, currencyUnit, index, routeMarket } = SNAPSHOT_MARKETS[market]
  const source = useSnapshotMarketSummary(market, 'MARKETRY', false, false, LIVE_DAY)
  const { avgChangeRateUseSimple } = useSnapshotGraphPreferences(market, 'MARKETRY')
  const tierRange = useSnapshotTierRange(source.settingPrefix, source.tree)
  const sectorExclusion = useSnapshotSectorExclusion(source.settingPrefix, source.tree, tierRange.excludedMarketValueTiers)
  const { excludedIds } = sectorExclusion
  const colors = useSnapshotColorSettings({ taxonomy: 'MARKETRY', participantScope: routeMarket })
  const times = useMarketSnapshotTimes(market)
  const live = useMarketQuotes(market)
  const liveTime = live.data?.snapshotTime ?? null
  const liveDate = liveTime?.slice(0, 10) ?? null
  const shownMonth = month ?? liveDate?.slice(0, 7) ?? ''

  const closeDays = useMemo(() => {
    if (!times.data || shownMonth === '') return []
    return snapshotTimesAsDays(keepCloseRows(times.data.filter(time => time.startsWith(shownMonth)), closeClock))
      // 오늘은 종가가 나오기 전까지 지금 시세(live)로 채운다.
      .filter(day => day.date !== liveDate || (closeClock !== null && day.snapshotTime.slice(11, 16) === closeClock))
  }, [times.data, shownMonth, closeClock, liveDate])
  const quotes = useQueries({
    queries: closeDays.map(({ snapshotTime }) => {
      const query = marketQuotesQuery(market, snapshotTime)
      return { queryKey: query.queryKey, queryFn: ({ signal }: { signal: AbortSignal }) => queued(query.queryFn, signal), staleTime: Infinity }
    }),
    combine: combineDays,
  })
  const firstDate = shownMonth === '' ? null : `${shownMonth}-01`
  const closes = useMarketIndexCloses(market, firstDate && shiftDate(firstDate, -INDEX_LOOKBACK_DAYS), firstDate && shiftDate(`${nextMonthKey(shownMonth)}-01`, -1))

  const { treeOf } = source
  const { minIndex, maxIndex, tiers, excludedMarketValueTiers } = tierRange
  const stockCountLabel = useMemo(() => formatStockCountLabel(countVisibleItems(source.tree, excludedIds, excludedMarketValueTiers), source.totalCount), [source.tree, source.totalCount, excludedIds, excludedMarketValueTiers])
  const isFullRange = minIndex === 0 && maxIndex === tiers.length - 1
  const liveIndex = source.indexBars[0].value
  const days = useMemo(() => {
    const tradingDays = [...new Set((times.data ?? []).map(time => time.slice(0, 10)))]
    const dayOf = (date: string, snapshot: MarketQuoteSnapshot | undefined): CalendarDay => {
      const tree = treeOf(snapshot)
      // 종목 범위는 그날의 시가총액 순위로 정한다(GRAPH에서 그 날짜를 볼 때와 같다).
      const excludedTiers = isFullRange ? new Set<string>() : valueRangeExclusions(snapshotMarketValueSteps(tree), minIndex, maxIndex)
      const closeRate = indexChangeRate(closes.data ?? [], tradingDays, date, date)
      return {
        groups: tree.length === 0 ? null : groupRatesByDepth(tree, excludedIds as ReadonlySet<number>, excludedTiers, avgChangeRateUseSimple),
        indexes: [{ name: index.name, value: closeRate ?? (date === liveDate ? liveIndex : null) }],
      }
    }
    const map = new Map(closeDays.map(({ date }, position) => [date, dayOf(date, quotes.snapshots[position])]))
    // 프리마켓에는 지수가 움직이지 않아 비워 둔다.
    const isPremarket = market === 'USA' && liveTime !== null && usaSessionAt(liveTime) === '프리마켓'
    if (liveDate !== null && liveDate.startsWith(shownMonth) && !map.has(liveDate) && !isPremarket) map.set(liveDate, dayOf(liveDate, live.data))
    return map
  }, [market, index.name, times.data, closes.data, closeDays, quotes.snapshots, live.data, liveTime, liveDate, liveIndex, shownMonth, treeOf, excludedIds, isFullRange, minIndex, maxIndex, avgChangeRateUseSimple])

  const isError = source.isError || times.isError || live.isError || closes.isError || quotes.isError
  const isLoading = source.isLoading || times.isLoading || live.isLoading || closes.isLoading
  const retry = () => { void Promise.all([source.refetchAll(), closes.refetch(), quotes.retry()]) }
  return {
    days,
    liveDate,
    liveTime: closeDays.some(day => day.date === liveDate) ? null : liveTime,
    state: isError ? { status: 'error', retry } : isLoading ? { status: 'loading' } : { status: 'ready' },
    colors,
    filters: { valueRange: { ...tierRange, excluded: excludedMarketValueTiers }, sectorExclusion },
    currencyUnit,
    useSimpleAverage: avgChangeRateUseSimple,
    stockCountLabel,
    isComplete: !isLoading && !isError && quotes.isSuccess,
  }
}
