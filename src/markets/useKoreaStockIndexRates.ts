import { useCallback, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getHeatmap } from '@/api/heatmap'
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

export function useKoreaStockIndexRates({ snapshotTime, available, regular, enabled }: { snapshotTime: string | null; available: boolean; regular: boolean; enabled: boolean }): StockChangeIndex {
  const query = useQuery({
    queryKey: ['stock-change-index', snapshotTime],
    enabled: enabled && available && regular && snapshotTime !== null,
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
  const rates = query.data
  const rateOf = useCallback((item: HeatmapItem) => rates?.get(item.stockCode) ?? null, [rates])
  return useMemo<StockChangeIndex>(() => {
    if (!available) return { rateOf: null, reason: '기간·애프터 기준 등락률을 보는 동안에는\n지수와 비교할 수 없습니다.' }
    if (!regular) return { rateOf: null, reason: INDEX_OUTSIDE_REGULAR_REASON }
    if (query.isLoading || (query.isFetching && !rates)) return { rateOf: null, reason: '지수 값을 불러오는 중입니다.' }
    if (!rates || rates.size === 0) return { rateOf: null, reason: '이 시각의 지수 값이 없습니다.' }
    return { rateOf, reason: '' }
  }, [available, regular, query.isLoading, query.isFetching, rates, rateOf])
}
