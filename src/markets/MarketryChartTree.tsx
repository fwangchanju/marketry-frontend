import { useMemo, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import client from '@/api/client'
import { INFREQUENT_DATA_CACHE } from '@/hooks/cacheConfig'
import { useHeatmap } from '@/hooks/useHeatmap'
import { useMarketQuotes } from '@/markets/useMarketQuotes'
import { useMarketStocks } from '@/markets/useMarketStocks'
import { useSnapshotClassification } from '@/markets/useSnapshotClassification'
import type { HeatmapSectorNode } from '@/types/api'
import { SNAPSHOT_MARKET_LIST, snapshotMarketInfo, type SnapshotMarket } from '@/utils/markets'
import type { RouteMarket } from '@/utils/mobileMarketRoutes'
import { buildSnapshotTree } from '@/utils/snapshotTree'

// 트리를 받는 중이면 nodes가 undefined다.
export type ChartTree = { nodes: readonly HeatmapSectorNode[] | undefined; isError: boolean }

// CHART 화면이 종목 이름·경로 줄·시가총액 1위를 찾는 분류 트리 — 그 나라 지도의 MARKETRY 분류와 같다(로그인 없이 읽는다).
// 한국은 전 종목 MARKETRY 지도를, 일본·미국은 지도와 같은 방법으로 최신 시세에서 만든 트리를 쓴다.
// 시장마다 부르는 조회가 달라서 훅 대신 부품으로 나누고, 트리를 children에 넘긴다.
export default function MarketryChartTree({ market, children }: { market: RouteMarket; children: (tree: ChartTree) => ReactNode }) {
  const snapshotMarket = SNAPSHOT_MARKET_LIST.find(item => item.routeSegment === market)?.id
  return snapshotMarket ? <SnapshotTree market={snapshotMarket}>{children}</SnapshotTree> : <KoreaTree>{children}</KoreaTree>
}

function KoreaTree({ children }: { children: (tree: ChartTree) => ReactNode }) {
  const heatmap = useHeatmap('ALL_STOCK', 'MARKETRY', false)
  return children({ nodes: heatmap.data?.items, isError: heatmap.isError })
}

function SnapshotTree({ market, children }: { market: SnapshotMarket; children: (tree: ChartTree) => ReactNode }) {
  const { routeSegment } = snapshotMarketInfo(market)
  const { categories, classifications } = useSnapshotClassification(market, 'MARKETRY')
  const names = useQuery({ queryKey: [routeSegment, 'names'], queryFn: async () => (await client.get<Record<string, string>>(`/${routeSegment}/stock-names`)).data, ...INFREQUENT_DATA_CACHE })
  const listed = useMarketStocks(market)
  const quotes = useMarketQuotes(market)
  const nodes = useMemo(() => {
    if (!categories.data || !classifications.data || !names.data || !listed.stocks || !quotes.data?.snapshotTime) return undefined
    return buildSnapshotTree(listed.stocks, categories.data, classifications.data, names.data, quotes.data.quotes, quotes.data.snapshotTime)
  }, [categories.data, classifications.data, names.data, listed.stocks, quotes.data])
  return children({ nodes, isError: categories.isError || classifications.isError || names.isError || listed.isError || quotes.isError })
}
