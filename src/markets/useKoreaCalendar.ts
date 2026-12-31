import { useMemo } from 'react'
import { useQueries, useQuery, type UseQueryResult } from '@tanstack/react-query'
import { getHeatmap, getMonthCloses } from '@/api/heatmap'
import { getMarketIndexHistory } from '@/api/marketSummary'
import { MARKET_DATA_CACHE } from '@/hooks/cacheConfig'
import { heatmapKeys } from '@/hooks/queryKeys'
import type { HeatmapSectorNode } from '@/types/api'
import { useHeatmap, useSnapshotDays } from '@/hooks/useHeatmap'
import { useMarketSummary } from '@/hooks/useMarketSummary'
import { useTradingSession } from '@/hooks/useTradingSession'
import type { CalendarDay, CalendarSource } from '@/markets/calendarSource'
import { useKoreaSettings } from '@/markets/useKoreaSettings'
import { groupRatesByDepth, ratesOnlyTree } from '@/utils/leadingGroups'
import { monthCloseTrees } from '@/utils/monthCloseTrees'
import { queued } from '@/utils/requestQueue'
import { collectItems } from '@/utils/sectorAverage'
import { countVisibleItems } from '@/utils/sectorExclusion'
import { formatStockCountLabel } from '@/utils/stockCountLabel'
import { getKstDate } from '@/utils/tradingWindow'

const INDEXES = [{ market: 'KOSPI', name: '코스피' }, { market: 'KOSDAQ', name: '코스닥' }] as const

const combineTrees = (results: UseQueryResult<HeatmapSectorNode[]>[]) => ({
  trees: results.map(result => result.data),
  isError: results.some(result => result.isError),
  isSuccess: results.every(result => result.isSuccess),
  retry: () => Promise.all(results.filter(result => result.isError).map(result => result.refetch())),
})

// 한국 CALENDAR의 한 달. month가 null이면 최근 달이다. 분류는 COMPARE처럼 MARKETRY만 쓴다.
export function useKoreaCalendar(month: string | null): CalendarSource {
  const settings = useKoreaSettings({ compare: true })
  const { settingsModalProps, avgChangeRateUseSimple, excludedMarketValueTiers, isMarketValueTierRangeReady, colors } = settings
  const { excludedIds } = settings.sectorExclusion
  const session = useTradingSession()
  const live = useHeatmap('ALL_STOCK', 'MARKETRY', false)
  const summary = useMarketSummary()
  const liveDate = live.data?.snapshotTime?.slice(0, 10) ?? null
  const shownMonth = month ?? liveDate?.slice(0, 7) ?? ''
  const closeDays = useSnapshotDays('ALL_STOCK', shownMonth, { enabled: shownMonth !== '' })
  // 오늘은 정규장이 끝날 때까지 목록에 5분마다 바뀌는 시각으로 들어 있어 빼고, 아래에서 지금 시세로 채운다.
  const openDate = session === '프리마켓' || session === '정규장' ? getKstDate(new Date()) : null
  const pastDays = useMemo(() => (closeDays.data ?? []).filter(day => day.date !== openDate), [closeDays.data, openDate])
  const indexHistory = useQuery({ queryKey: ['market-index-history', shownMonth], queryFn: () => getMarketIndexHistory(shownMonth), enabled: shownMonth !== '', ...MARKET_DATA_CACHE })

  // 지난 날짜는 한 달치를 한 번에 받는다. 종목 구성·평균 방식은 받은 값으로 다시 계산해, 바꿀 때마다 새로 받지 않는다.
  const isSettingsReady = !settings.isLoading && isMarketValueTierRangeReady
  const monthCloses = useQuery({
    queryKey: heatmapKeys.monthCloses(shownMonth),
    queryFn: async () => monthCloseTrees(await getMonthCloses(shownMonth)),
    enabled: shownMonth !== '',
    staleTime: Infinity,
    gcTime: 30 * 60_000,
  })
  // 한 달치에 없는 날(장이 끝난 오늘, 화면을 켜 둔 채 넘어간 날)만 그날 지도를 따로 받는다.
  const closes = useQueries({
    queries: pastDays.map(({ snapshotTime }) => ({
      queryKey: [...heatmapKeys.all, 'rates-only', snapshotTime],
      queryFn: ({ signal }: { signal: AbortSignal }) => queued(async () => ratesOnlyTree((await getHeatmap('ALL_STOCK', 'MARKETRY', snapshotTime)).items), signal),
      enabled: monthCloses.isSuccess && !monthCloses.data.has(snapshotTime),
      staleTime: Infinity,
      gcTime: 30 * 60_000,
    })),
    combine: combineTrees,
  })
  const closeTrees = useMemo(() => pastDays.map(({ snapshotTime }, index) => monthCloses.data?.get(snapshotTime) ?? closes.trees[index]), [pastDays, monthCloses.data, closes.trees])
  const closeGroups = useMemo(
    () => closeTrees.map(tree => (tree && isSettingsReady ? groupRatesByDepth(tree, excludedIds, excludedMarketValueTiers, avgChangeRateUseSimple) : null)),
    [closeTrees, isSettingsReady, excludedIds, excludedMarketValueTiers, avgChangeRateUseSimple],
  )

  const liveGroups = useMemo(() => groupRatesByDepth(live.data?.items ?? [], excludedIds, excludedMarketValueTiers, avgChangeRateUseSimple), [live.data, excludedIds, excludedMarketValueTiers, avgChangeRateUseSimple])
  const overviews = summary.data?.marketOverviews
  // 오늘 지수는 종가 기록이 들어오기 전까지 지금 값이다.
  const indexRate = (market: 'KOSPI' | 'KOSDAQ', date: string) =>
    indexHistory.data?.find(row => row.market === market && row.snapshotTime.startsWith(date))?.changeRate
    ?? (date === liveDate && overviews?.snapshotTime?.startsWith(date) ? overviews.items.find(item => item.market === market)?.changeRate : undefined)
    ?? null
  const indexesOf = (date: string) => INDEXES.map(({ market, name }) => ({ name, value: indexRate(market, date) }))
  const days = new Map<string, CalendarDay>(pastDays.map(({ date }, index) => [date, {
    groups: closeGroups[index] ?? null,
    indexes: indexesOf(date),
  }]))
  // 오늘은 종가가 나오기 전까지 지금 시세로 채운다. 프리마켓에는 지수가 움직이지 않아 비워 둔다.
  if (liveDate !== null && liveDate.startsWith(shownMonth) && closeDays.data && !days.has(liveDate) && session !== '프리마켓') {
    days.set(liveDate, { groups: isSettingsReady ? liveGroups : null, indexes: indexesOf(liveDate) })
  }

  const liveTree = live.data?.items
  // 분모에는 정지로 지도에서 뺀 종목도 더해 GRAPH와 맞춘다.
  const stockCountLabel = useMemo(() => formatStockCountLabel(
    countVisibleItems(liveTree ?? [], excludedIds, excludedMarketValueTiers),
    (liveTree ?? []).reduce((sum, node) => sum + collectItems(node).length, 0) + (live.data?.suspendedStockCount ?? 0),
  ), [liveTree, live.data?.suspendedStockCount, excludedIds, excludedMarketValueTiers])

  const queries = [live, closeDays, indexHistory, monthCloses]
  const isError = settings.isError || closes.isError || queries.some(query => query.isError)
  const isLoading = live.isLoading || closeDays.isLoading || indexHistory.isLoading || !isSettingsReady
  const retry = () => { void Promise.all([settings.refetchHeatmap(), ...queries.filter(query => query.isError).map(query => query.refetch()), closes.retry()]) }
  return {
    days,
    liveDate,
    liveTime: pastDays.some(day => day.date === liveDate) ? null : live.data?.snapshotTime ?? null,
    state: isError ? { status: 'error', retry } : isLoading ? { status: 'loading' } : { status: 'ready' },
    colors,
    filters: {
      valueRange: { tiers: settingsModalProps.tiers, slot: settingsModalProps.tierRangeSlot, setSlot: settingsModalProps.onChangeTierRangeSlot, minIndex: settingsModalProps.tierRangeMinIndex, maxIndex: settingsModalProps.tierRangeMaxIndex, setRange: settingsModalProps.onChangeTierRange, excluded: excludedMarketValueTiers },
      sectorExclusion: settings.sectorExclusion,
    },
    currencyUnit: '원',
    useSimpleAverage: avgChangeRateUseSimple,
    stockCountLabel,
    isComplete: !isLoading && !isError && closeTrees.every(tree => tree !== undefined),
  }
}
