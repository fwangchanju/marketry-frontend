import { useCallback, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getHeatmap } from '@/api/heatmap'
import { getMarketIndexHistory, getMarketIndexIntraday } from '@/api/marketSummary'
import type { HeatmapItem, HeatmapSectorNode } from '@/types/api'
import { closeChangeRate } from '@/utils/indexChange'
import type { RangeBaseKind } from '@/utils/rangeChangeRate'
import { INDEX_AFTER_HOURS_UNSUPPORTED_REASON, INDEX_OUTSIDE_REGULAR_REASON, type StockChangeIndex } from '@/markets/stockChangeFilter'

const INDEX_MARKETS = ['KOSPI', 'KOSDAQ'] as const
type IndexMarket = (typeof INDEX_MARKETS)[number]

function collectCodes(nodes: readonly HeatmapSectorNode[], into: string[]): string[] {
  for (const node of nodes) {
    for (const item of node.items) into.push(item.stockCode)
    collectCodes(node.children, into)
  }
  return into
}

type RangeBase = { baseSnapshotTime: string; baseKind: RangeBaseKind }

// 한국 종목 등락 방향의 지수 기준 — 코스피 종목은 코스피, 코스닥 종목은 코스닥과 비교한다.
// 지도와 같은 시각의 코스피·코스닥 지도 조회에 그 시각 지수와 그 시장 종목 목록이 같이 오므로 둘 다 여기서 얻는다(그래프 화면의 N분 전 대비와 같은 조회).
// 애프터 별도 기준 등락률은 지수가 정규장 종가에 멈춰 있어 비교하지 않는다(available=false). 기간 등락률은 시작일 전 영업일 종가 대비 종료 시각의 지수 기간 등락률로 비교한다.
export function isKoreaRegularSnapshot(snapshotTime: string | null, open: string, close: string): boolean {
  const clock = snapshotTime?.slice(11, 16) ?? ''
  return clock >= open && clock <= `${close.slice(0, 3)}${Number(close.slice(3)) + 5}`
}

// 하루 재생 중에는 칸마다 코스피·코스닥 지도를 받지 않는다. 칸마다 받는 동안 지수 대비가 막혔다 풀리며 깜빡이고 그 순간 0% 대비로 걸렀다(2026-12-18 제보).
// 그날 지수는 GRAPH 재생과 같은 조회로 한 번에 받고, 어느 종목이 코스피·코스닥인지는 하루 안에 바뀌지 않으니 그날 한 번만 받는다.
export function useKoreaStockIndexRates({ snapshotTime, available, regular, enabled, replayDate = null, range }: { snapshotTime: string | null; available: boolean; regular: boolean; enabled: boolean; replayDate?: string | null; range?: RangeBase | null }): StockChangeIndex {
  const isReplay = replayDate !== null
  const queryClient = useQueryClient()
  const isRange = range !== undefined
  // range === null이면 기간 모드인데 기준 스냅샷이 아직 없다(로딩).
  const rangeReady = !isRange || range !== null
  const wanted = enabled && available && regular && snapshotTime !== null && rangeReady

  // 하루(비기간) — 종료 스냅샷의 지수 등락률을 그대로 쓴다.
  const query = useQuery({
    queryKey: ['stock-change-index', snapshotTime],
    enabled: wanted && !isReplay && !isRange,
    staleTime: Infinity,
    queryFn: async () => {
      const responses = await Promise.all(INDEX_MARKETS.map(market => getHeatmap(market, 'KRX', snapshotTime!)))
      const rates = new Map<string, number>()
      responses.forEach((response, i) => {
        const overview = response.marketOverview
        // 그 시각의 지수가 아니면 쓰지 않는다(더 앞 시각 값으로 대신하지 않는다).
        if (overview?.market !== INDEX_MARKETS[i] || overview.snapshotTime !== snapshotTime) return
        for (const code of collectCodes(response.items, [])) rates.set(code, overview.changeRate)
      })
      return rates
    },
  })

  // 기간 — 기준(시작일 전 영업일) 스냅샷 지수값 대비 종료 스냅샷 지수값의 등락률. 종목 기간 등락률과 같은 기준(전 영업일 종가 → 종료 시각 값)이다.
  const rangeQuery = useQuery({
    queryKey: ['stock-change-index-range', range?.baseSnapshotTime, range?.baseKind, snapshotTime],
    enabled: wanted && !isReplay && isRange && range !== null,
    staleTime: Infinity,
    queryFn: async () => {
      const base = range!
      // 기준 지수값은 날짜별 지수 기록(SUMMARY 지수 막대와 같은 조회)에서 가져온다. 지도 조회의 지수값은 2026년 중반 이후 날짜에만 있어
      // YTD처럼 긴 기간의 기준일에는 비어 있었다(2026-12-20 제보).
      const baseDate = base.baseSnapshotTime.slice(0, 10)
      const [endResponses, historyRows] = await Promise.all([
        Promise.all(INDEX_MARKETS.map(market => getHeatmap(market, 'KRX', snapshotTime!))),
        queryClient.fetchQuery({ queryKey: ['market-index-history', baseDate.slice(0, 7)], queryFn: () => getMarketIndexHistory(baseDate.slice(0, 7)), staleTime: 60_000, gcTime: 30 * 60_000 }),
      ])
      const baseValueByMarket = new Map<IndexMarket, number>()
      for (const market of INDEX_MARKETS) {
        const row = historyRows.find(candidate => candidate.market === market && candidate.snapshotTime.slice(0, 10) === baseDate)
        if (!row) continue
        // 'close'는 기준일 종가(지수값), 'previousClose'는 시작일의 전일 종가(앞선 거래일이 없을 때의 대비책) — 종목 기간 등락률·SUMMARY 막대와 같다.
        baseValueByMarket.set(market, base.baseKind === 'close' ? row.indexValue : row.indexValue - row.changeValue)
      }
      // 종료 지수값은 같은 시각 지도 조회 값을 쓰고, 없으면(지수값이 없던 옛 날짜) 그날 날짜별 지수 기록의 종가를 쓴다.
      const endDate = snapshotTime!.slice(0, 10)
      const endHistoryRows = endDate.slice(0, 7) === baseDate.slice(0, 7) ? historyRows : await queryClient.fetchQuery({ queryKey: ['market-index-history', endDate.slice(0, 7)], queryFn: () => getMarketIndexHistory(endDate.slice(0, 7)), staleTime: 60_000, gcTime: 30 * 60_000 })
      const rates = new Map<string, number>()
      endResponses.forEach((response, i) => {
        const overview = response.marketOverview
        const endValue = overview?.market === INDEX_MARKETS[i] && overview.snapshotTime === snapshotTime
          ? overview.indexValue
          : endHistoryRows.find(candidate => candidate.market === INDEX_MARKETS[i] && candidate.snapshotTime.slice(0, 10) === endDate)?.indexValue
        const rate = closeChangeRate(baseValueByMarket.get(INDEX_MARKETS[i]), endValue)
        if (rate === null) return
        for (const code of collectCodes(response.items, [])) rates.set(code, rate)
      })
      return rates
    },
  })

  const membersQuery = useQuery({
    queryKey: ['stock-change-index-members', replayDate],
    enabled: wanted && isReplay,
    staleTime: Infinity,
    queryFn: async () => {
      const responses = await Promise.all(INDEX_MARKETS.map(market => getHeatmap(market, 'KRX', snapshotTime!)))
      const members = new Map<string, IndexMarket>()
      responses.forEach((response, i) => {
        for (const code of collectCodes(response.items, [])) members.set(code, INDEX_MARKETS[i])
      })
      return members
    },
  })
  // GRAPH 재생과 같은 저장 값·같은 조회 이름이라, 같은 날을 이미 받았으면 그대로 쓴다.
  const dayQuery = useQuery({
    queryKey: ['market-index-intraday', replayDate ?? ''],
    enabled: wanted && isReplay,
    staleTime: 60_000,
    queryFn: () => getMarketIndexIntraday(replayDate!),
  })
  const replayRates = useMemo(() => {
    if (!isReplay || !membersQuery.data || !dayQuery.data) return undefined
    const byMarket = new Map<string, number>()
    for (const item of dayQuery.data) {
      if (item.snapshotTime === snapshotTime) byMarket.set(item.market, item.changeRate)
    }
    const rates = new Map<string, number>()
    for (const [code, market] of membersQuery.data) {
      const rate = byMarket.get(market)
      if (rate !== undefined) rates.set(code, rate)
    }
    return rates
  }, [isReplay, membersQuery.data, dayQuery.data, snapshotTime])

  const rates = isReplay ? replayRates : isRange ? rangeQuery.data : query.data
  const activeLoading = isRange ? rangeQuery.isLoading : query.isLoading
  const activeFetching = isRange ? rangeQuery.isFetching : query.isFetching
  const isLoading = isRange && !rangeReady
    ? true
    : isReplay
      ? membersQuery.isLoading || dayQuery.isLoading || ((membersQuery.isFetching || dayQuery.isFetching) && !rates)
      : activeLoading || (activeFetching && !rates)
  const rateOf = useCallback((item: HeatmapItem) => rates?.get(item.stockCode) ?? null, [rates])
  return useMemo<StockChangeIndex>(() => {
    if (!available) return { rateOf: null, reason: INDEX_AFTER_HOURS_UNSUPPORTED_REASON }
    if (!regular) return { rateOf: null, reason: INDEX_OUTSIDE_REGULAR_REASON }
    if (isLoading) return { rateOf: null, reason: '지수 값을 불러오는 중입니다.' }
    if (!rates || rates.size === 0) return { rateOf: null, reason: '이 시각의 지수 값이 없습니다.' }
    return { rateOf, reason: '' }
  }, [available, regular, isLoading, rates, rateOf])
}
