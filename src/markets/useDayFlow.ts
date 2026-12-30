import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import client from '@/api/client'
import { getMarketIndexIntraday } from '@/api/marketSummary'
import type { MarketId } from '@/markets/marketContract'
import { alignDayFlow, alignIndexFlow, type DayFlow, type FlowSeries } from '@/utils/dayFlow'
import type { IntradayIndexQuote } from '@/utils/indexChange'
import { trimUsaEarlyCloseIndex } from '@/utils/usaEarlyClose'
import { hasSnapshotReplay, snapshotCloseTime } from '@/utils/replayTimes'

type IndexQuotes = Record<string, IntradayIndexQuote[]>

// 시장마다 하루치 등락률을 받는 주소와 장중 지수.
const SOURCES: Record<MarketId, { path: string; indexes: (date: string) => Promise<IndexQuotes> }> = {
  KOREA: {
    path: '/map/day-flow',
    indexes: async date => {
      const rows = await getMarketIndexIntraday(date)
      return Object.fromEntries((['KOSPI', 'KOSDAQ'] as const).map(id => [`market-index:${id}`, rows.filter(row => row.market === id)]))
    },
  },
  JAPAN: {
    path: '/japan/quotes/day-flow',
    indexes: async date => ({ 'market-index:NIKKEI225': (await client.get<IntradayIndexQuote[]>('/japan/index-quotes', { params: { date } })).data }),
  },
  USA: {
    path: '/usa/quotes/day-flow',
    indexes: async date => ({ 'market-index:SP500': (await client.get<IntradayIndexQuote[]>('/usa/index-quotes', { params: { date } })).data }),
  },
  TAIWAN: {
    path: '/taiwan/quotes/day-flow',
    indexes: async date => ({ 'market-index:TAIEX': (await client.get<IntradayIndexQuote[]>('/taiwan/index-quotes', { params: { date } })).data }),
  },
}

const RETRY_INCOMPLETE_MS = 60_000

export interface DayFlowData {
  flow: DayFlow
  indexFlows: ReadonlyMap<string, FlowSeries>
}

// 하루 재생과 같은 시각들의 종목별 등락률과 지수. 선이나 우클릭 창을 볼 때만 받는다.
export function useDayFlow(market: MarketId, times: readonly string[] | null, enabled: boolean) {
  const source = SOURCES[market]
  const from = times?.[0] ?? null
  const to = times?.at(-1) ?? null
  const query = useQuery({
    enabled: enabled && from !== null && to !== null,
    queryKey: ['day-flow', market, from, to],
    queryFn: async () => {
      if (from === null || to === null) throw new Error('하루 흐름을 받을 시각이 없다.')
      const [flow, indexes] = await Promise.all([
        client.get<DayFlow>(source.path, { params: { from, to } }).then(response => response.data),
        // 지수를 못 받아도 그룹과 종목의 선은 그린다.
        source.indexes(from.slice(0, 10)).catch((): IndexQuotes => ({})),
      ])
      return { flow, indexes }
    },
    // 장중에는 5분마다 마지막 시각이 바뀐다. 새 자료가 올 때까지 같은 날의 앞 자료를 그대로 보여 준다.
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey[1] === market && previousQuery.queryKey[2] === from ? previous : undefined),
    staleTime: state => (state.state.data?.flow.times.at(-1)?.slice(0, 16) === to?.slice(0, 16) ? Infinity : RETRY_INCOMPLETE_MS),
  })
  const data = useMemo<DayFlowData | null>(() => {
    if (!query.data || times === null) return null
    const { flow, indexes } = query.data
    const closeTime = hasSnapshotReplay(market) ? snapshotCloseTime(market) : null
    return {
      flow: alignDayFlow(flow, times),
      indexFlows: new Map(Object.entries(indexes).map(([key, quotes]) => [key, alignIndexFlow(market === 'USA' ? trimUsaEarlyCloseIndex(quotes) : quotes, times, closeTime)])),
    }
  }, [query.data, times, market])
  return { data, isLoading: query.isLoading, isError: query.isError, refetch: query.refetch }
}
