import { useCallback, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getHeatmap } from '@/api/heatmap'
import { getMarketIndexIntraday } from '@/api/marketSummary'
import type { HeatmapItem, HeatmapSectorNode } from '@/types/api'
import { INDEX_OUTSIDE_REGULAR_REASON, type StockChangeIndex } from '@/markets/stockChangeFilter'

const INDEX_MARKETS = ['KOSPI', 'KOSDAQ'] as const

function collectCodes(nodes: readonly HeatmapSectorNode[], into: string[]): string[] {
  for (const node of nodes) {
    for (const item of node.items) into.push(item.stockCode)
    collectCodes(node.children, into)
  }
  return into
}

// 한국 종목 등락 방향의 지수 기준 — 코스피 종목은 코스피, 코스닥 종목은 코스닥과 비교한다.
// 지도와 같은 시각의 코스피·코스닥 지도 조회에 그 시각 지수와 그 시장 종목 목록이 같이 오므로 둘 다 여기서 얻는다(그래프 화면의 N분 전 대비와 같은 조회).
// 기간 등락률과 애프터 기준 등락률은 지수에 같은 기준 값이 없어 비교하지 않는다(available=false).
export function isKoreaRegularSnapshot(snapshotTime: string | null): boolean {
  const clock = snapshotTime?.slice(11, 16) ?? ''
  return clock >= '09:00' && clock < '15:40'
}

// 하루 재생 중에는 칸마다 코스피·코스닥 지도를 받지 않는다. 칸마다 받는 동안 지수 대비가 막혔다 풀리며 깜빡이고 그 순간 0% 대비로 걸렀다(2026-12-18 제보).
// 그날 지수는 GRAPH 재생과 같은 조회로 한 번에 받고, 어느 종목이 코스피·코스닥인지는 하루 안에 바뀌지 않으니 그날 한 번만 받는다.
export function useKoreaStockIndexRates({ snapshotTime, available, regular, enabled, replayDate = null }: { snapshotTime: string | null; available: boolean; regular: boolean; enabled: boolean; replayDate?: string | null }): StockChangeIndex {
  const isReplay = replayDate !== null
  const wanted = enabled && available && regular && snapshotTime !== null
  const query = useQuery({
    queryKey: ['stock-change-index', snapshotTime],
    enabled: wanted && !isReplay,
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
  const membersQuery = useQuery({
    queryKey: ['stock-change-index-members', replayDate],
    enabled: wanted && isReplay,
    staleTime: Infinity,
    queryFn: async () => {
      const responses = await Promise.all(INDEX_MARKETS.map(market => getHeatmap(market, 'KRX', snapshotTime!)))
      const members = new Map<string, (typeof INDEX_MARKETS)[number]>()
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
  const rates = isReplay ? replayRates : query.data
  const isLoading = isReplay
    ? membersQuery.isLoading || dayQuery.isLoading || ((membersQuery.isFetching || dayQuery.isFetching) && !rates)
    : query.isLoading || (query.isFetching && !rates)
  const rateOf = useCallback((item: HeatmapItem) => rates?.get(item.stockCode) ?? null, [rates])
  return useMemo<StockChangeIndex>(() => {
    if (!available) return { rateOf: null, reason: '기간·애프터 기준 등락률을 보는 동안에는\n지수와 비교할 수 없습니다.' }
    if (!regular) return { rateOf: null, reason: INDEX_OUTSIDE_REGULAR_REASON }
    if (isLoading) return { rateOf: null, reason: '지수 값을 불러오는 중입니다.' }
    if (!rates || rates.size === 0) return { rateOf: null, reason: '이 시각의 지수 값이 없습니다.' }
    return { rateOf, reason: '' }
  }, [available, regular, isLoading, rates, rateOf])
}
